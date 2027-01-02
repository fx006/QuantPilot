import asyncio
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta
from functools import lru_cache
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware

from tools.import_reports import collect
from tools.prepare import FILES
from tools.update_market import RECENT, SHANGHAI, update

from . import assistant, example, market, reports, settings


def ready(path: Path):
    return all((path / f"{name}.parquet").exists() for name in FILES)


history = lru_cache(1)(market.History)
recent = market.History(RECENT) if ready(RECENT) else None
auto = os.getenv("QUANTPILOT_AUTO_UPDATE", "1") == "1"
status = {"running": False, "message": "", "auto": auto}


def refresh():
    global recent
    last = recent.dates[-1] if recent else ""
    try:
        through = update(last, lambda msg: status.update(message=msg))
        if through > last:
            # 发布完成后替换整个数据集，正在查看的请求继续使用原对象。
            recent = market.History(RECENT)
        price_message = f"行情已核对至 {through} 收盘"
    except Exception as error:
        logging.exception("盘后更新未完成")
        price_message = f"行情更新未完成，保留原数据。{error}"
    try:
        if not settings.state.feed.reports:
            status.update(message=f"{price_message} · 已关闭财报同步")
            return
        added = collect(lambda msg: status.update(message=msg))
        if added:
            market.History.day.cache_clear()
        status.update(message=f"{price_message} · 财报新增 {added} 条")
    except Exception as error:
        logging.exception("财报更新未完成")
        status.update(message=f"{price_message} · 财报保留上次结果。{error}")
    finally:
        status.update(running=False)


job: asyncio.Task | None = None


def start_update():
    global job
    if not status["running"]:
        status.update(running=True, message="正在检查盘后数据")
        job = asyncio.create_task(asyncio.to_thread(refresh))


async def daily_check():
    startup = True
    while True:
        settings.reschedule.clear()
        feed = settings.state.feed
        if not feed.auto:
            await settings.reschedule.wait()
            startup = False
            continue
        now = datetime.now(SHANGHAI)
        h, m = map(int, feed.time.split(":"))
        at = now.replace(hour=h, minute=m, second=0, microsecond=0)
        due = at if now >= at else at - timedelta(days=1)
        if startup and recent and (recent.dates[-1] < str(due.date()) or now >= at):
            start_update()
        startup = False
        try:
            await asyncio.wait_for(
                settings.reschedule.wait(),
                (due + timedelta(days=1) - now).total_seconds(),
            )
        except asyncio.TimeoutError:
            start_update()


@asynccontextmanager
async def lifespan(app: FastAPI):
    clock = asyncio.create_task(daily_check()) if auto else None
    yield
    if clock:
        clock.cancel()


app = FastAPI(title="QuantPilot", version="0.5.0", lifespan=lifespan)
app.include_router(assistant.router)
app.include_router(settings.router)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)
app.add_middleware(GZipMiddleware, minimum_size=2000, compresslevel=3)


@app.get("/api/dates")
def dates():
    return {
        "history": market.DATES if ready(market.DATA) else [],
        "recent": recent.dates if recent else [],
        "demo": example.DATES,
        "update": dict(status, auto=auto and settings.state.feed.auto),
        "config": settings.public(),
        "allowAuto": auto,
        "assistant": assistant.status(),
        "reportsVersion": str(reports.PATH.stat().st_mtime_ns)
        if reports.PATH.exists()
        else "",
    }


@app.post("/api/update", status_code=202)
async def update_now():
    start_update()
    return dates()


def source(d):
    if d in example.DATES:
        return example
    if recent and d in recent.dates:
        return recent
    if d in market.DATES and ready(market.DATA):
        return history()
    raise HTTPException(404, "未收录该交易日")


@app.get("/api/day/{d}")
def daily(d: str):
    return JSONResponse(source(d).day(d))


@app.get("/api/bars/{d}")
def bars(d: str, codes: str):
    data = source(d)
    selected = codes.split(",")
    known = {s["code"] for s in data.day(d)["stocks"]}
    if not set(selected) <= known:
        raise HTTPException(404, "该交易日未收录此证券")
    return {code: data.bars(d, code) for code in selected}


@app.get("/api/review/{start}/{code}")
def review(start: str, code: str, through: str):
    data = source(start)
    if source(through) is not data or through < start:
        raise HTTPException(400, "请选择同一行情区间内的后续交易日")
    if data is example:
        return [
            dict(date=d, **s)
            for d in example.DATES
            if start < d <= through
            for s in example.day(d)["stocks"]
            if s["code"] == code
        ]
    if code not in data.raw.loc[start].index:
        raise HTTPException(404, "研究日缺少该证券")
    return data.review(start, code, through)


@app.post("/api/forward/{d}")
def forward(d: str, codes: list[str]):
    data = source(d)
    if data is example:
        raise HTTPException(400, "请使用真实行情区间进行复盘。")
    return data.forward(d, codes, data.dates[-1])


@app.get("/api/financials/{d}/{code}")
def financials(d: str, code: str):
    data = source(d)
    if data is example or code not in data.raw.loc[d].index:
        raise HTTPException(404, "当日没有该证券")
    return reports.detail(d, code)


@app.get("/api/company/{d}/{code}")
def company(d: str, code: str):
    data = source(d)
    if data is example or code not in data.raw.loc[d].index:
        raise HTTPException(404, "当日没有该证券")
    try:
        filings = reports.notices(d, code) if settings.state.feed.notices else []
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        filings = None
    if filings:
        filings = [dict(entry) for entry in filings[:15]]
        # 以披露前最后一个收盘为基准，最晚只看到所选交易日收盘。
        for item in filings:
            base = next(
                (
                    day
                    for day in reversed(data.days)
                    if day + " 15:00:00" < item["time"]
                ),
                None,
            )
            if base:
                item["base"] = base
                item["after"] = data.forward(base, [code], d)
    return dict(report=reports.detail(d, code), notices=filings)


dist = market.DATA.parent / "apps" / "web" / "dist"
if dist.exists():
    # 每次打开都核对入口文件，避免升级后浏览器继续加载旧版资源。
    @app.get("/", include_in_schema=False)
    @app.get("/index.html", include_in_schema=False)
    def workbench():
        return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})

    app.mount("/", StaticFiles(directory=dist, html=True))
