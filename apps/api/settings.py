"""单机设置。凭据仅在本机服务进程与用户私有配置目录中使用。"""

import asyncio
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ValidationError

router = APIRouter(prefix="/api/settings")
CONFIG = (
    Path(os.getenv("QUANTPILOT_CONFIG_DIR", Path.home() / ".config" / "quantpilot"))
    / "settings.json"
)
Task = Literal["interpret", "explain", "stock"]
TASKS = ("interpret", "explain", "stock")
Vendor = Literal["deep", "ali", "open", "custom"]


class Profile(BaseModel):
    url: str
    model: str
    api: Literal["Chat Completions", "Responses"] = "Chat Completions"
    time: int = Field(default=45, ge=5, le=300)


class AI(BaseModel):
    source: Literal["local", "cloud"] = "local"
    context: Literal[4096, 8192, 16384] = 8192
    vendor: Vendor = "deep"
    profiles: dict[Vendor, Profile] = {
        "deep": Profile(url="https://api.deepseek.com", model="deepseek-v4-pro"),
        "ali": Profile(
            url="https://dashscope.aliyuncs.com/compatible-mode/v1", model="qwen-plus"
        ),
        "open": Profile(
            url="https://api.openai.com/v1", api="Responses", model="gpt-6.3-astra"
        ),
        "custom": Profile(url="", model=""),
    }
    customTasks: bool = False
    routes: dict[Task, str] = {task: "default" for task in TASKS}


class Feed(BaseModel):
    source: Literal["recent", "history", "demo"] = "recent"
    auto: bool = True
    reports: bool = True
    notices: bool = True
    time: str = Field(default="18:30", pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")


class Config(BaseModel):
    ai: AI = AI()
    feed: Feed = Feed()
    keys: dict[Vendor, str] = {}


state = Config.model_validate_json(CONFIG.read_text()) if CONFIG.exists() else Config()
reschedule = asyncio.Event()


def public():
    data = state.model_dump(exclude={"keys"})
    for name, key in state.keys.items():
        data["ai"]["profiles"][name]["last4"] = key[-4:] if len(key) > 4 else "••••"
    return data


def persist(new):
    global state
    CONFIG.parent.mkdir(parents=True, mode=0o700, exist_ok=True)
    # 同目录临时文件权限为 0600，写入成功才替换现有配置。
    with NamedTemporaryFile(dir=CONFIG.parent, mode="w", delete=False) as f:
        f.write(new.model_dump_json())
    os.replace(f.name, CONFIG)
    state = new
    return public()


@router.put("/feed")
async def save_feed(feed: Feed):
    result = persist(state.model_copy(update={"feed": feed}))
    reschedule.set()
    return result


def resolve(ai, task=None):
    target = ai.routes.get(task, "default") if ai.customTasks and task else "default"
    if target == "default":
        target = ai.source
    if target == "local":
        return None
    if target == "cloud":
        return ai.vendor, ai.profiles[ai.vendor].model
    vendor, _, model = target.partition(":")
    if vendor not in ai.profiles or not model:
        raise HTTPException(400, "请重新选择任务模型。")
    return vendor, model


def endpoint(p):
    try:
        url = httpx.URL(p.url)
    except httpx.InvalidURL:
        raise HTTPException(400, "接口地址格式错误。")
    local = url.host in ("localhost", "127.0.0.1", "::1") and url.scheme == "http"
    if (
        not url.host
        or not (local or url.scheme == "https")
        or url.userinfo
        or url.query
        or url.fragment
    ):
        raise HTTPException(
            400, "请使用不含密钥或查询参数的 HTTPS 地址，本机接口可用 HTTP。"
        )
    suffix = "/responses" if p.api == "Responses" else "/chat/completions"
    base = str(url).rstrip("/")
    return base if base.endswith(suffix) else base + suffix


async def cloud(config, target, system, user):
    vendor, model = target
    p = config.ai.profiles[vendor]
    address = endpoint(p)
    key = config.keys.get(vendor)
    if not model.strip():
        raise HTTPException(400, "请填写模型 ID。")
    if not key and vendor != "custom":
        raise HTTPException(
            400, "请先填写该厂商的 API 密钥。更换接口地址后需重新填写。"
        )
    headers = {"Authorization": "Bearer " + key} if key else {}
    content = json.dumps(user, ensure_ascii=False, separators=(",", ":"))
    if p.api == "Responses":
        body = dict(
            model=model,
            instructions=system,
            input=content,
            store=False,
            max_output_tokens=3000,
        )
    else:
        body = dict(
            model=model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": content},
            ],
        )
        if vendor == "deep":
            body["thinking"] = {"type": "disabled"}
        if vendor == "ali":
            body["enable_thinking"] = False
    try:
        async with httpx.AsyncClient(timeout=p.time, follow_redirects=False) as client:
            response = await client.post(address, json=body, headers=headers)
        if not response.is_success:
            msg = {
                401: "鉴权失败，请更换 API 密钥。",
                403: "请检查密钥及模型访问权限。",
                404: "找不到接口或模型，请核对地址和模型 ID。",
                429: "请求受限，请检查额度或调用频率。",
                400: "请求参数不被支持，请核对协议和模型 ID。",
            }.get(response.status_code, "请检查模型服务、地址和协议。")
            raise HTTPException(502, f"厂商返回 {response.status_code}，{msg}")
        data = response.json()
        if p.api == "Responses":
            answer = data.get("output_text") or "".join(
                part["text"]
                for msg in data["output"]
                for part in msg.get("content", [])
                if part.get("type") == "output_text"
            )
        else:
            answer = data["choices"][0]["message"]["content"]
        if not answer.strip():
            raise ValueError()
        return answer.strip(), data.get("model") or model
    except httpx.TimeoutException:
        raise HTTPException(504, "连接超时，请检查服务或调整超时秒数。")
    except httpx.HTTPError:
        raise HTTPException(502, "无法连接模型服务，请核对地址和网络。")
    except (ValueError, KeyError, IndexError, AttributeError, TypeError):
        raise HTTPException(502, "返回内容与所选接口协议不符，请核对模型和协议。")


def candidate(body):
    # 手工读取含凭据的请求，避免校验错误把原始输入回显给浏览器。
    try:
        ai = AI.model_validate(body["ai"])
        if set(ai.profiles) != set(state.ai.profiles):
            raise ValueError()
    except (KeyError, ValueError, ValidationError):
        raise HTTPException(400, "请核对模型配置及超时秒数。")
    v = ai.vendor
    p = ai.profiles[v]
    p.url = p.url.strip().rstrip("/")
    p.model = p.model.strip()
    if p.url:
        endpoint(p)
    keys = dict(state.keys)
    for other in ai.profiles:
        if other != v:
            ai.profiles[other] = state.ai.profiles[other]
    if p.url != state.ai.profiles[v].url:
        keys.pop(v, None)
    if "key" in body:
        if not isinstance(body["key"], str):
            raise HTTPException(400, "密钥格式有误。")
        key = body["key"].strip()
        if key:
            if not key.isascii() or any(
                ch.isspace() or not ch.isprintable() for ch in key
            ):
                raise HTTPException(400, "请检查密钥中的空格或特殊字符。")
            keys[v] = key
        else:
            keys.pop(v, None)
    return Config(ai=ai, feed=state.feed, keys=keys)


# 仅复用刚通过固定样例的同一配置，避免测试后再点保存重复计费。
tested = None


@router.post("/test")
async def test_ai(body: dict):
    return await configure(body, False)


@router.put("/ai")
async def save_ai(body: dict):
    return await configure(body, True)


async def configure(body: dict, save: bool):
    global tested
    draft = candidate(body)
    ai = draft.ai
    targets = {resolve(ai, t) for t in (None, *TASKS)}
    previous = {resolve(state.ai, t) for t in (None, *TASKS)}
    names = []
    if not (save and tested and tested.ai == ai and tested.keys == draft.keys):
        for target in targets:
            if target is None:
                continue
            v, model = target
            if (
                save
                and target in previous
                and draft.keys.get(v) == state.keys.get(v)
                and ai.profiles[v] == state.ai.profiles[v]
            ):
                continue
            raw, actual = await cloud(
                draft,
                target,
                '仅返回一行 JSON 对象 {"ok":true}，不作解释。',
                {"任务": "连接测试"},
            )
            try:
                if (
                    json.loads(
                        raw.removeprefix("```json").removesuffix("```").strip()
                    ).get("ok")
                    is not True
                ):
                    raise ValueError()
            except (ValueError, AttributeError):
                raise HTTPException(502, "连接成功，但模型未按要求输出结构化 JSON。")
            names.append(actual)
    if save:
        draft.feed = state.feed
        result = persist(draft)
        tested = None
        return result
    tested = draft if names else None
    return {"models": names}
