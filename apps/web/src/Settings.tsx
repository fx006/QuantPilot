import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  Sparkles,
  Database,
  ChartNoAxesCombined,
  SlidersHorizontal,
  Bell,
  Monitor,
  FolderOpen,
  Check,
  ChevronDown,
  RotateCcw,
  ShieldCheck,
  Cpu,
  FileSearch,
  MessagesSquare,
  Plug,
  Workflow,
  X,
  Clock,
  RefreshCw,
  Download,
  Server,
  ArrowLeft,
  Info,
  ChartCandlestick,
  LoaderCircle,
} from "lucide-react";
import { Props, nav } from "./common";
import {
  factory,
  prefs,
  savePrefs,
  money,
  AI,
  Feed,
  Config,
  Provider,
  Task,
  route,
  taskNames,
  Prefs,
} from "./preferences";
import { codeText } from "./research";
import { Alerts } from "./Alerts";
const categories = [
  [
    "ai",
    "模型与助手",
    Sparkles,
    "云端 本地 问句 密钥 API 模型 连接 任务 Qwen DeepSeek 百炼 OpenAI",
  ],
  ["feed", "数据与更新", Database, "行情 盘后 财报 公告 时间 同步 自动"],
  ["research", "研究偏好", ChartNoAxesCombined, "默认页面 入口 追问 周期 K线"],
  [
    "rules",
    "策略参数",
    SlidersHorizontal,
    "权重 名额 并集 交集 动量 趋势 排名",
  ],
  ["alarms", "跟踪提醒", Bell, "通知 观察线 变化 研究"],
  ["display", "界面显示", Monitor, "密度 涨跌 颜色 表格 代码 精度"],
  ["backup", "配置管理", FolderOpen, "偏好 导出 备份"],
] as const;
const vendors = {
  deep: {
    name: "DeepSeek",
    image: "deepseek-color",
    models: {
      "deepseek-v4-pro": "DeepSeek V4 Pro",
      "deepseek-flash": "DeepSeek Flash",
    },
    url: "https://api.deepseek.com",
  },
  ali: {
    name: "阿里云百炼",
    image: "bailian-color",
    models: { "qwen-plus": "Qwen Plus", "qwen-flash": "Qwen Flash" },
    url: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  },
  open: {
    name: "OpenAI",
    image: "openai",
    models: {
      "gpt-6.3-astra": "GPT-6.3 Astra",
      "gpt-6.2-sol": "GPT-6.2 Sol",
      "gpt-6-luna": "GPT-6 Luna",
    },
    url: "https://api.openai.com/v1",
  },
  custom: { name: "自定义兼容接口", image: "", models: {}, url: "" },
};
const tasks = Object.keys(taskNames) as Task[];
const providers = Object.keys(vendors) as Provider[];
const initialFeed: Feed = {
  auto: true,
  source: "recent",
  time: "18:30",
  reports: true,
  notices: true,
};
const initialRoutes = {
  interpret: "default",
  explain: "default",
  stock: "default",
};
const brand = (id: string) =>
  id ? (
    <img src={"/settings/" + id + ".svg"} width={24} alt="" />
  ) : (
    <Server size={20} />
  );
const title = (v: Provider, id: string) =>
  (vendors[v].models as Record<string, string>)[id] || id || "待填写";
const taskLabel = (ai: AI, t: Task) => {
  const { model, vendor } = route(ai, t);
  return vendor
    ? vendors[vendor].name + " · " + title(vendor, model)
    : "本地 · " + model;
};
type Section = (typeof categories)[number][0];
type Draft = Config & Prefs;
type Child = ReactNode;
function select(
  label: string,
  value: string | number,
  opts: Record<string, string> | string[],
  set: (v: string) => void,
  icon?: Child,
  disabled = false,
) {
  const rows = Array.isArray(opts)
    ? opts.map((v) => [v, v])
    : Object.entries(opts);
  return (
    <div className={"select " + (icon ? "logo" : "")}>
      {icon && <span className="selicon">{icon}</span>}
      <select
        aria-label={label}
        value={String(value)}
        onChange={(e) => set(e.target.value)}
        disabled={disabled}
      >
        {rows.map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
      <span className="end">
        <ChevronDown size={17} />
      </span>
    </div>
  );
}
function toggle(
  label: string,
  value: boolean,
  set: (v: boolean) => void,
  disabled = false,
) {
  return (
    <button
      type="button"
      className="switch"
      aria-label={label}
      role="switch"
      aria-checked={value}
      disabled={disabled}
      onClick={() => set(!value)}
    />
  );
}
function inputNum(
  label: string,
  value: number,
  unit: string,
  set: (n: number) => void,
  min = 1,
  max = 5000,
) {
  return (
    <div className="num">
      <input
        aria-label={label}
        type="number"
        required
        className="control"
        value={Number.isNaN(value) ? "" : value}
        min={min}
        max={max}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
      <span>{unit}</span>
    </div>
  );
}
function seg(
  name: string,
  opts: string[],
  active: string,
  set: (s: string) => void,
) {
  return (
    <div className="seg" role="group" aria-label={name}>
      {opts.map((x) => (
        <button
          type="button"
          aria-pressed={x === active}
          key={x}
          className={x === active ? "active" : ""}
          onClick={() => set(x)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
function field(name: Child, children: Child) {
  return (
    <div className="field">
      <div className="label">{name}</div>
      {children}
    </div>
  );
}
function badge(text: string, tone = "") {
  return <span className={"status " + tone}>{text}</span>;
}
function note(children: Child, cls = "") {
  return (
    <div className={"callout " + cls}>
      <Info size={16} />
      <div>{children}</div>
    </div>
  );
}
function row(
  name: string,
  desc: Child,
  control: Child,
  icon?: Child,
  tone = "",
) {
  return (
    <div className="item" key={name}>
      {icon && <div className={"boxicon " + tone}>{icon}</div>}
      <div className="info">
        <h3>{name}</h3>
        {desc && <p className="sub">{desc}</p>}
      </div>
      {control}
    </div>
  );
}
function card(name: string, content: Child, extra?: Child, desc?: string) {
  return (
    <section className="card">
      <div className="sectionhead between">
        <div>
          <h2>{name}</h2>
          {desc && <p className="subtl">{desc}</p>}
        </div>
        {extra}
      </div>
      {content}
    </section>
  );
}
function items(...children: Child[]) {
  return <div className="items">{children}</div>;
}
function button(
  name: string,
  click: () => void,
  cls = "link",
  icon?: Child,
  disabled = false,
) {
  return (
    <button type="button" className={cls} onClick={click} disabled={disabled}>
      {icon}
      {name}
    </button>
  );
}
async function api<T>(path: string, body: object, method = "POST"): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(
      typeof data.detail === "string" ? data.detail : "请检查配置内容。",
    );
  return data;
}

export function Settings({ w }: Props) {
  const [page, setPage] = useState<Section>("ai");
  const [saved, setSaved] = useState<Draft>(() => ({
    ...prefs,
    ...w.dates.config,
  }));
  const [draft, setDraft] = useState(saved);
  const [adv, expand] = useState(false),
    [manual, setManual] = useState(false);
  const [secret, key] = useState<string>();
  const [flash, setFlash] = useState<{ ok: boolean; text: string }>();
  const [pending, busy] = useState(false);
  const [pop, dialog] = useState(""),
    [query, search] = useState("");
  const [next, setNext] = useState("");
  const sheet = useRef<HTMLDialogElement>(null),
    pane = useRef<HTMLFieldSetElement>(null);
  const {
    ai: a,
    feed: f,
    display: d,
    alarms: g,
    research: r,
    rules: s,
  } = draft;
  const v = a.vendor,
    p = a.profiles[v],
    factoryVendor = vendors[v],
    local = a.source === "local";
  const last =
    p.url === saved.ai.profiles[v].url ? saved.ai.profiles[v].last4 : undefined;
  const isCustom =
    v === "custom" || manual || !(p.model in factoryVendor.models);
  const dirty =
    page !== "backup" &&
    (secret !== undefined ||
      JSON.stringify(saved[page]) !== JSON.stringify(draft[page]));
  const current = categories.find((c) => c[0] === page)!;
  const valid = () => {
    const bad = pane.current?.querySelector<HTMLInputElement>("input:invalid");
    if (bad) {
      bad.reportValidity();
      return false;
    }
    return true;
  };
  function update<K extends keyof Draft>(k: K, partial: Partial<Draft[K]>) {
    setFlash(undefined);
    setDraft((prev) => ({ ...prev, [k]: { ...prev[k], ...partial } }));
  }
  const model = (patch: Partial<AI>) => update("ai", patch);
  const profile = (patch: Partial<typeof p>) =>
    model({ profiles: { ...a.profiles, [v]: { ...p, ...patch } } });
  function clear() {
    key(undefined);
    expand(false);
    setManual(false);
    setFlash(undefined);
    dialog("");
  }
  function change(to: string) {
    clear();
    if (to.startsWith("#")) {
      w.go(to.slice(1));
      return;
    }
    setPage(to as Section);
    window.scrollTo(0, 0);
  }
  function go(to: string) {
    if (pending) return;
    if (to === page) {
      dialog("");
      return;
    }
    if (dirty) {
      setNext(to);
      dialog("切换设置页面");
      return;
    }
    change(to);
  }
  function undo() {
    setDraft(saved);
    clear();
  }
  function reset() {
    if (page === "ai")
      model({
        source: "local",
        context: 8192,
        customTasks: false,
        routes: initialRoutes,
        profiles: saved.ai.profiles,
        vendor: saved.ai.vendor,
      });
    else if (page === "feed") update("feed", initialFeed);
    else if (page !== "backup") setDraft({ ...draft, [page]: factory[page] });
    clear();
  }
  async function run(test = false, to?: string) {
    dialog("");
    if (pending || !valid()) return;
    busy(true);
    setFlash(undefined);
    try {
      let result = draft;
      if (page === "ai") {
        const body = { ai: a, key: secret };
        if (test) {
          const data = local
            ? await api<{ models: string[] }>(
                "assistant/local-test?context=" + a.context,
                {},
              )
            : await api<{ models: string[] }>("settings/test", body);
          setFlash({
            ok: true,
            text:
              "测试通过 · " +
              data.models.join("、") +
              " 已返回结果。尚未保存的配置不影响当前任务。",
          });
          return;
        }
        result = {
          ...draft,
          ...(await api<Config>("settings/ai", body, "PUT")),
        };
        w.refresh(false);
      } else if (page === "feed") {
        result = {
          ...draft,
          ...(await api<Config>("settings/feed", f, "PUT")),
        };
        w.refresh(false);
      } else {
        if (page === "rules" && s.factor && total !== 100)
          throw Error("四项趋势权重需合计 100%。");
        savePrefs({ research: r, rules: s, display: d, alarms: g });
        if (page === "research" && w.page !== "screen") w.setMode(r.start);
        if (page === "rules" && !w.q.methods.length && !w.q.subset && !w.prior)
          w.apply(
            {
              ...w.q,
              limits: { trend: s.trend, momentum: s.momentum },
              union: s.join === "并集",
              weights: s.factor && !w.demo ? [...s.weights] : undefined,
            },
            false,
          );
      }
      setDraft(result);
      setSaved(result);
      clear();
      w.setTip(current[1] + "已保存");
      if (to) change(to);
    } catch (e) {
      setFlash({
        ok: false,
        text: (e as Error).message + " 未更改已保存的配置。",
      });
    } finally {
      busy(false);
    }
  }
  useEffect(() => {
    const panel = w.panel;
    if (panel.kind === "setting") {
      if (panel.id === "search") {
        search("");
        dialog("搜索设置");
      } else go(panel.id!);
      w.close();
    }
    if (panel.kind === "leave-settings") {
      go("#" + panel.id);
      w.close();
    }
  }, [w.panel]);
  useEffect(() => {
    const el = sheet.current;
    if (pop && !el?.open) el?.showModal();
    else if (!pop) el?.close();
  }, [pop]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pop) {
        go("#" + w.page);
        return;
      }
      if (!e.metaKey && !e.ctrlKey) return;
      if (e.key === "k") {
        e.preventDefault();
        search("");
        dialog("搜索设置");
      }
      if (e.key === "s" && !pop && page !== "backup") {
        e.preventDefault();
        run();
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  });
  const total = s.weights.reduce((n, t) => n + t, 0);
  const trial =
    flash && note(flash.text, (flash.ok ? "good" : "bad") + " topgap");
  const wait = pending ? <LoaderCircle size={17} className="spin" /> : null;
  function cloud() {
    const address = field(
      "接口地址",
      <input
        type="url"
        required
        className="control"
        aria-label="接口地址"
        placeholder="https://api.example.com/v1"
        value={p.url}
        onChange={(e) => {
          key(undefined);
          profile({ url: e.target.value });
        }}
      />,
    );
    const protocol = field(
      "接口协议",
      select("接口协议", p.api, ["Chat Completions", "Responses"], (api) =>
        profile({ api }),
      ),
    );
    const id = field(
      "模型 ID",
      <input
        className="control"
        required
        aria-label="模型 ID"
        value={p.model}
        placeholder="填写厂商模型 ID"
        onChange={(e) => profile({ model: e.target.value })}
      />,
    );
    return (
      <>
        <div className="pair">
          {field(
            "模型服务商",
            select(
              "模型服务商",
              v,
              Object.fromEntries(providers.map((id) => [id, vendors[id].name])),
              (vendor) => {
                clear();
                model({
                  vendor: vendor as Provider,
                  profiles: saved.ai.profiles,
                  routes: Object.fromEntries(
                    tasks.map((t) => [
                      t,
                      a.routes[t] === "local" ? "local" : "default",
                    ]),
                  ) as AI["routes"],
                });
              },
              brand(factoryVendor.image),
            ),
          )}
          {v === "custom"
            ? id
            : field(
                "模型名称",
                select(
                  "模型名称",
                  isCustom ? "other" : p.model,
                  { ...factoryVendor.models, other: "手动填写模型 ID" },
                  (code) => {
                    setManual(code === "other");
                    profile({ model: code === "other" ? "" : code });
                  },
                ),
              )}
        </div>
        {v === "custom" ? (
          <div className="pair topgap">
            {address}
            {protocol}
          </div>
        ) : (
          isCustom && <div className="topgap">{id}</div>
        )}
        <div className="topgap">
          {field(
            "API 密钥",
            <div className="line credrow">
              <div className="grow credential">
                {last && secret === undefined ? (
                  <>
                    <span className="clip grow mask">••••••••••••{last}</span>
                    {button("更换", () => key(""), "link change")}
                    {button("清除", () => dialog("清除密钥"), "link danger")}
                  </>
                ) : (
                  <>
                    <input
                      className="grow"
                      aria-label="API 密钥"
                      type="password"
                      autoComplete="new-password"
                      placeholder={
                        v === "custom" ? "无鉴权接口可留空" : "输入 API 密钥"
                      }
                      value={secret ?? ""}
                      onChange={(e) => {
                        key(e.target.value);
                        setFlash(undefined);
                      }}
                    />
                    {last && button("取消更换", () => key(undefined), "link")}
                  </>
                )}
              </div>
              {button(
                pending ? "测试中…" : "测试连接",
                () => run(true),
                "btn",
                wait || <Plug size={18} />,
                pending,
              )}
            </div>,
          )}
        </div>
        <p className="note mt4">
          密钥只交由本机后端保存。测试和保存新模型时将使用固定小样例，厂商可能计费。
        </p>
        {trial}
        <div className="between advhead">
          {button(
            "高级设置",
            () => expand(!adv),
            "link gray",
            <ChevronDown className={adv ? "flip" : ""} size={16} />,
          )}
          {privacy}
        </div>
        {adv && (
          <div className="details">
            {v !== "custom" && (
              <div className="pair">
                {address}
                {protocol}
              </div>
            )}
            <div className="pair">
              {field(
                "实际模型 ID",
                <input className="control mono" disabled value={p.model} />,
              )}
              {field(
                "请求超时",
                inputNum(
                  "请求超时",
                  p.time,
                  "秒",
                  (time) => profile({ time }),
                  5,
                  300,
                ),
              )}
            </div>
            <div className="between">
              <p className="note">
                更换地址需重新填写密钥。地址中请勿包含凭据。
                {v === "ali" ? "可填写百炼控制台的业务空间专属地址。" : ""}
              </p>
              {button("恢复厂商预设", () => {
                key(undefined);
                profile({
                  url: factoryVendor.url,
                  time: 45,
                  api: v === "open" ? "Responses" : "Chat Completions",
                });
              })}
            </div>
          </div>
        )}
      </>
    );
  }
  const privacy = button(
    "查看发送内容",
    () => dialog("将发送哪些内容"),
    "link",
    <ShieldCheck size={16} />,
  );
  function models() {
    const def = local ? "Qwen3-4B" : title(v, p.model);
    const opts: Record<string, string> = {
      default: "跟随默认 · " + def,
      local: "本地 · Qwen3-4B",
    };
    for (const provider of providers) {
      const pr = a.profiles[provider];
      if (
        !(provider === v && !local) &&
        !pr.last4 &&
        !(provider === "custom" && pr.url && pr.model)
      )
        continue;
      for (const code of new Set([
        pr.model,
        ...Object.keys(vendors[provider].models),
      ])) {
        if (code)
          opts[provider + ":" + code] = "云端 · " + title(provider, code);
      }
    }
    if (Object.keys(opts).length === 2) opts.setup = "配置云端模型…";
    const status = pending
      ? badge("测试中", "off")
      : flash
        ? badge(flash.ok ? "测试通过" : "配置未生效", flash.ok ? "" : "error")
        : local
          ? w.dates.assistant?.available
            ? badge("本机可用")
            : badge("尚未安装", "off")
          : !dirty
            ? badge("已配置")
            : badge("待测试", "off");
    return (
      <>
        {card(
          "默认模型",
          <>
            <div className="modes">
              {(["local", "cloud"] as const).map((source, i) => {
                const active = source === a.source;
                return (
                  <button
                    key={source}
                    aria-pressed={active}
                    className={"modeCard " + (active ? "chosen" : "")}
                    onClick={() => {
                      if (!active) {
                        clear();
                        model(
                          source === "local"
                            ? {
                                source,
                                routes: initialRoutes,
                                profiles: saved.ai.profiles,
                                vendor: saved.ai.vendor,
                              }
                            : { source },
                        );
                      }
                    }}
                  >
                    <img src={"/settings/" + source + ".svg"} alt="" />
                    <div>
                      <b>{i ? "云端模型" : "本地模型"}</b>
                      <p>
                        {i ? "通过厂商 API 调用模型" : "可离线运行，无需密钥"}
                      </p>
                    </div>
                    <span className="radio">
                      {active && <Check size={13} />}
                    </span>
                  </button>
                );
              })}
            </div>
            {local ? (
              <>
                <div className="pair">
                  {field(
                    "本地模型",
                    select(
                      "本地模型",
                      "Qwen3-4B",
                      ["Qwen3-4B"],
                      () => {},
                      brand("qwen-color"),
                    ),
                  )}
                  {field(
                    "上下文长度",
                    select(
                      "上下文长度",
                      a.context,
                      {
                        "4096": "4,096 tokens",
                        "8192": "8,192 tokens",
                        "16384": "16,384 tokens",
                      },
                      (s) => model({ context: +s }),
                    ),
                  )}
                </div>
                <div className="between topgap wrap">
                  <div>
                    <b className="small">{w.dates.assistant?.name}</b>
                    <div className="note">
                      {w.dates.assistant?.available
                        ? "MLX 本机推理 · 4-bit 量化 · 无需 API 密钥"
                        : "在 Apple Silicon 上运行 ./tools/setup_assistant.sh 安装本地模型"}
                    </div>
                  </div>
                  {button(
                    pending ? "运行中…" : "测试运行",
                    () => run(true),
                    "btn",
                    wait || <Cpu size={17} />,
                  )}
                </div>
                {trial}
                <div className="between advhead wrap">
                  <p className="note">
                    {tasks.some((t) => route(a, t).vendor)
                      ? "部分任务单独指定了云端模型。"
                      : "当前所有模型任务都在本机运行。"}
                    {secret === "" ? "保存后清除密钥。" : ""}
                  </p>
                  {privacy}
                </div>
              </>
            ) : (
              cloud()
            )}
          </>,
          status,
        )}
        {card(
          "按任务分配模型",
          <>
            {a.customTasks &&
              items(
                ...tasks.map((t, i) => {
                  const to = route(a, t).vendor;
                  return row(
                    taskNames[t],
                    [
                      "将自然语言转为可编辑的选股条件",
                      "解释入选原因、策略差异与名单变化",
                      "结合量价、同行和财报梳理正反证据",
                    ][i],
                    select(
                      taskNames[t] + "模型",
                      a.routes[t],
                      opts,
                      (id) =>
                        id === "setup"
                          ? model({ source: "cloud" })
                          : model({ routes: { ...a.routes, [t]: id } }),
                      brand(to ? vendors[to].image : "qwen-color"),
                    ),
                    [
                      <MessagesSquare />,
                      <ChartNoAxesCombined />,
                      <FileSearch />,
                    ][i],
                    ["", "purple", "aqua"][i],
                  );
                }),
              )}
            <div className="capline between">
              <span>行情指标、筛选和排名始终由本地计算引擎完成。</span>
              {button(
                "预览任务分配",
                () => dialog("任务分配预览"),
                "link",
                <Workflow size={16} />,
              )}
            </div>
          </>,
          toggle("按任务分配模型", a.customTasks, (customTasks) =>
            model({ customTasks }),
          ),
          a.customTasks
            ? "可为每项任务单独选择本地或云端模型。"
            : "所有研究任务均使用默认模型 " + def + "。",
        )}
      </>
    );
  }

  const plan = f.auto ? "每日 " + f.time + " · 北京时间" : "仅手动检查";
  function feed() {
    return (
      <>
        {card(
          "行情与财报",
          items(
            row(
              "启动时打开",
              "切换到历史回放不会覆盖盘后行情。",
              select(
                "启动时打开",
                f.source,
                {
                  recent: "最新盘后行情",
                  history: "历史行情回放",
                  demo: "示例数据",
                },
                (source) =>
                  update("feed", { source: source as Feed["source"] }),
              ),
            ),
            row(
              "沪深 A 股日线",
              "BaoStock · 盘后行情截至 " +
                (w.dates.recent.at(-1) ?? "尚未导入"),
              button(
                w.dates.update.running ? "更新中" : "立即更新",
                () => w.refresh(),
                "btn small",
                <RefreshCw size={16} />,
                w.dates.update.running || dirty,
              ),
              <Database />,
            ),
            row(
              "同步财务报表",
              "检查新报告期和修订版本，保留原始披露记录。",
              toggle("同步财务报表", f.reports, (reports) =>
                update("feed", { reports }),
              ),
            ),
            row(
              "显示公司公告",
              "在个股研究中展示公告时间、原文和事件复盘。",
              toggle("显示公司公告", f.notices, (notices) =>
                update("feed", { notices }),
              ),
            ),
          ),
          badge("本机数据", "off"),
        )}
        {card(
          "盘后自动更新",
          items(
            row(
              "检查时间",
              "服务运行时按北京时间检查新数据。",
              <input
                className="control"
                type="time"
                min="15:00"
                required
                disabled={!f.auto}
                aria-label="检查时间"
                value={f.time}
                onChange={(e) => update("feed", { time: e.target.value })}
              />,
              <Clock />,
              "purple",
            ),
            row(
              "更新内容",
              f.reports ? "日线行情与财报增量" : "仅日线行情",
              button("预览计划", () => dialog("盘后更新计划")),
            ),
          ),
          toggle("盘后自动更新", f.auto, (auto) => update("feed", { auto })),
          f.auto ? "每日收盘后检查一次。" : "自动更新已暂停，仍可手动检查。",
        )}
        {!w.dates.allowAuto &&
          note("当前服务通过环境变量关闭了自动更新。", "warn")}
        {note(
          dirty
            ? "请先保存修改，再手动更新。"
            : w.dates.update.message || "更新不会切换当前研究日。",
        )}
      </>
    );
  }
  function research() {
    return (
      <>
        {card(
          "默认研究方式",
          items(
            row(
              "启动页面",
              "每次打开工作台时优先展示。",
              select(
                "启动页面",
                r.landing,
                Object.fromEntries(nav),
                (landing) => update("research", { landing }),
              ),
            ),
            row(
              "智能选股入口",
              "保留三个选股入口，可随时切换。",
              seg("智能选股入口", modes, modes[r.start], (v) =>
                update("research", { start: modes.indexOf(v) }),
              ),
            ),
            row(
              "多股对比周期",
              "新建对比时的初始收益周期。",
              seg("多股对比周期", ["5 日", "20 日"], r.period + " 日", (v) =>
                update("research", { period: parseInt(v) }),
              ),
            ),
            row(
              "个股 K 线范围",
              "进入个股页面时展示的交易日数量。",
              select(
                "个股 K 线范围",
                r.bars,
                { "20": "20 个交易日", "60": "60 个交易日" },
                (bars) => update("research", { bars: +bars }),
              ),
            ),
          ),
        )}
        {card(
          "研究助手",
          items(
            row(
              "解读详略",
              "简明版先展示结论和关键依据，详细版展开对照数据。",
              seg("解读详略", ["简明", "标准", "详细"], r.detail, (detail) =>
                update("research", { detail }),
              ),
            ),
            row(
              "连续追问继承原条件",
              "修改时只改点名项，完整新问题独立筛选。",
              toggle("连续追问继承原条件", r.follow, (follow) =>
                update("research", { follow }),
              ),
            ),
          ),
          button("查看个股研判", () => go("#stock")),
        )}
        {note("研究偏好用于新研究。已保存的条件、名单和五日观察线保持原样。")}
      </>
    );
  }
  const modes = ["AI 选股", "策略选股", "条件选股"];
  function rules() {
    const colors = ["#2b61ed", "#5b96fc", "#33b6b1", "#9878e9"];
    return (
      <>
        {card(
          "智能选股默认参数",
          items(
            row(
              "四因子趋势",
              "默认截取趋势榜前 N 名。",
              inputNum("四因子趋势名额", s.trend, "只", (trend) =>
                update("rules", { trend }),
              ),
              <ChartNoAxesCombined />,
            ),
            row(
              "纯动量",
              "按近 20 日表现排名，名额独立设置。",
              inputNum("纯动量名额", s.momentum, "只", (momentum) =>
                update("rules", { momentum }),
              ),
              <ChartCandlestick />,
              "purple",
            ),
            row(
              "双榜组合方式",
              "同时选用两种策略时的初始关系。",
              seg("双榜组合方式", ["交集", "并集"], s.join, (join) =>
                update("rules", { join }),
              ),
            ),
            row(
              "选择行业后",
              "行业筛选默认保留原榜名次，或在行业内重新排名。",
              select(
                "选择行业后",
                s.scope,
                ["全市场排名", "行业内重排"],
                (scope) => update("rules", { scope }),
              ),
            ),
          ),
          button("策略研究", () => go("#lab")),
        )}
        {card(
          "自定义趋势权重",
          <>
            <div className="weights topgap">
              {["行业强度", "行业超额", "距高点位置", "成交额活跃度"].map(
                (x, i) => (
                  <div key={x}>
                    {field(
                      <>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 2,
                            background: colors[i],
                          }}
                        />
                        {x}
                      </>,
                      s.factor ? (
                        inputNum(
                          x,
                          s.weights[i],
                          "%",
                          (val) =>
                            update("rules", {
                              weights: s.weights.map((n, j) =>
                                j === i ? val : n,
                              ),
                            }),
                          0,
                          100,
                        )
                      ) : (
                        <b className="f20">{s.weights[i]}%</b>
                      ),
                    )}
                  </div>
                ),
              )}
            </div>
            <div className="between small topgap mb16">
              <span className="sub">权重合计</span>
              <b className={total === 100 ? "green" : "red"}>
                {total || 0}%{total !== 100 ? " · 需合计 100%" : ""}
              </b>
            </div>
            <div className="barbg">
              {s.weights.map((n, i) => (
                <i
                  key={i}
                  style={{
                    width: (n * 100) / Math.max(1, total) + "%",
                    background: colors[i],
                  }}
                />
              ))}
            </div>
            <div className="capline between">
              <span>名额与权重用于新研究，明确输入的条件优先。</span>
              {s.factor &&
                button("还原权重", () =>
                  update("rules", { weights: factory.rules.weights }),
                )}
            </div>
          </>,
          toggle("自定义趋势权重", s.factor, (factor) =>
            update("rules", { factor, weights: factory.rules.weights }),
          ),
          "开启后使用个人方案，保留原版四因子趋势和历史排名。",
        )}
      </>
    );
  }
  function alarms() {
    const sw = (
      k: "transfer" | "change" | "low" | "report",
      label: string,
      desc: string,
    ) =>
      row(
        label,
        desc,
        toggle(label, g[k], (b) => update("alarms", { [k]: b }), !g.on),
      );
    return (
      <>
        {card(
          "站内提醒",
          items(
            sw("change", "名单新进与移出", "按相同条件对比相邻交易日。"),
            sw(
              "transfer",
              "留存股入选理由变化",
              "例如从两榜都有变为仅动量入选。",
            ),
            sw("low", "五日观察线触发", "首次失守下沿、突破或突破后回落。"),
            sw("report", "关注公司发布财报", "新报告在研究日可用时提醒。"),
            row(
              "展示方式",
              "在通知和我的跟踪中查看。",
              select(
                "展示方式",
                g.mode,
                ["汇总提醒", "逐条提醒"],
                (mode) => update("alarms", { mode }),
                undefined,
                !g.on,
              ),
            ),
          ),
          toggle("站内提醒", g.on, (on) => update("alarms", { on })),
          g.on ? "仅对已保存的研究和跟踪的公司生效。" : "已暂停全部站内提醒。",
        )}
        {card(
          "提醒预览",
          <div className="topgap">
            <Alerts w={w} options={g} preview />
          </div>,
          button("查看跟踪", () => go("#track")),
        )}
      </>
    );
  }
  function display() {
    return (
      <>
        {card(
          "界面与显示",
          items(
            row(
              "涨跌颜色",
              "同步用于行情、K 线和收益对比。",
              seg("涨跌颜色", ["红涨绿跌", "绿涨红跌"], d.color, (color) =>
                update("display", { color }),
              ),
            ),
            row(
              "表格密度",
              "控制选股名单和多股对比的行间距。",
              seg("表格密度", ["标准", "紧凑"], d.density, (density) =>
                update("display", { density }),
              ),
            ),
            row(
              "小数位数",
              "修改常规数值展示精度，计算结果保持不变。",
              select(
                "小数位数",
                d.digits,
                { "2": "2 位小数", "3": "3 位小数" },
                (digits) => update("display", { digits: +digits }),
              ),
            ),
            row(
              "成交额单位",
              "自动模式按数值大小选择单位。",
              seg("成交额单位", ["自动", "万元", "亿元"], d.unit, (unit) =>
                update("display", { unit }),
              ),
            ),
            row(
              "显示股票代码",
              "在公司名称下方显示股票代码。",
              toggle("显示股票代码", d.code, (code) =>
                update("display", { code }),
              ),
            ),
          ),
        )}
        {card(
          "表格预览",
          <div className={"example " + (d.density === "紧凑" ? "dense" : "")}>
            <div className="hd">
              <span>股票</span>
              <span>收盘价</span>
              <span>涨跌幅</span>
              <span>成交额</span>
            </div>
            {[
              w.stock,
              w.d.stocks.find(
                (s) => s.r1 != null && s.r1 * (w.stock.r1 || 1) < 0,
              ),
            ].map(
              (x) =>
                x && (
                  <div className="sample" key={x.code}>
                    <span>
                      {x.name}
                      {d.code && (
                        <small className="note block">{codeText(x.code)}</small>
                      )}
                    </span>
                    <span>{x.close?.toFixed(d.digits)}</span>
                    <span
                      style={{
                        color:
                          (x.r1 ?? 0) > 0 === (d.color === "红涨绿跌")
                            ? "#e5464c"
                            : "#009876",
                      }}
                    >
                      {x.r1 == null
                        ? "—"
                        : (x.r1 > 0 ? "+" : "") + x.r1.toFixed(d.digits) + "%"}
                    </span>
                    <span>{money(x.amount, d)}</span>
                  </div>
                ),
            )}
          </div>,
          badge(w.d.date + " · " + w.d.source, "off"),
        )}
      </>
    );
  }
  function backup() {
    const download = () => {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(prefs, null, 2)], {
          type: "application/json",
        }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "QuantPilot-个人偏好.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return (
      <>
        {card(
          "当前配置",
          items(
            row(
              "默认模型",
              local
                ? "本机 · Qwen3-4B"
                : vendors[v].name + " · " + title(v, p.model),
              button("修改模型", () => go("ai")),
              <Sparkles />,
            ),
            row(
              "盘后更新",
              plan,
              button("调整计划", () => go("feed")),
              <Database />,
              "aqua",
            ),
            row(
              "双榜组合",
              "趋势前 " + s.trend + " 和动量前 " + s.momentum + " 取" + s.join,
              button("调整参数", () => go("rules")),
              <SlidersHorizontal />,
              "purple",
            ),
          ),
          badge("本机工作台", "off"),
        )}
        {card(
          "管理设置",
          items(
            row(
              "导出偏好",
              "仅导出研究、策略、提醒和显示偏好。排除密钥、接口地址和个人研究。",
              button("导出 JSON", download, "btn", <Download size={16} />),
            ),
            row(
              "恢复个人偏好",
              "保留模型、更新计划和已保存的研究。",
              button(
                "恢复默认",
                () => dialog("恢复个人偏好"),
                "btn",
                <RotateCcw size={16} />,
              ),
            ),
          ),
        )}
        {note(
          "模型与更新计划由本机服务管理。个人偏好与研究记录保存在当前浏览器。",
        )}
      </>
    );
  }
  const close = () => dialog("");
  const kv = (k: string, v: string) => (
    <div key={k} className="kv">
      <span>{k}</span>
      <b>{v}</b>
    </div>
  );
  const dataScope = [
    r.follow
      ? "本次问句、选定范围、支持的字段，追问时附上当前条件、名额与组合关系。"
      : "本次问句、选定范围、可用字段和默认名额。",
    "研究问题、范围、条件、分组及跨日统计、一个变组样例及当前表序最多三只股票。",
    "研究问题、公司、研究日、行情、行业强弱、策略名次及相关财报摘要。",
  ];
  const confirm = button(
    "恢复默认",
    () => {
      if (page === "backup") {
        savePrefs(factory);
        const next = { ...saved, ...factory };
        setSaved(next);
        setDraft(next);
        w.setTip("已恢复个人偏好");
        clear();
      } else reset();
    },
    "btn primary",
  );
  return (
    <main className="qpSettings">
      <div className="titlebar">
        <div className="line title">
          <h1>系统设置</h1>
          {button(
            "返回研究",
            () => go("#" + w.page),
            "link gray",
            <ArrowLeft size={15} />,
          )}
        </div>
        {page !== "backup" && (
          <div className="line" id="commands">
            {dirty ? (
              <>
                <span className="dirty">有未保存的修改</span>
                {button(
                  "取消修改",
                  undo,
                  "link gray",
                  <RotateCcw size={16} />,
                  pending,
                )}
              </>
            ) : (
              button(
                "恢复默认",
                () => dialog("恢复本页默认设置"),
                "link gray",
                <RotateCcw size={16} />,
                pending,
              )
            )}
            {button(
              pending ? "请稍候" : "保存设置",
              () => run(),
              "btn primary",
              undefined,
              pending,
            )}
          </div>
        )}
      </div>
      <div className="layout">
        <aside>
          <nav id="categories" aria-label="设置分类">
            {categories.map(([id, name, Icon], i) => (
              <div key={id}>
                {(i === 0 || i === 4) && (
                  <div className={"sideHeading " + (i === 4 ? "second" : "")}>
                    {i ? "工作台" : "研究配置"}
                  </div>
                )}
                <button
                  className="sidebtn"
                  aria-current={id === page ? "page" : undefined}
                  onClick={() => go(id)}
                >
                  <Icon size={19} />
                  {name}
                </button>
              </div>
            ))}
          </nav>
        </aside>
        <fieldset id="pane" ref={pane} disabled={pending}>
          {{ ai: models, feed, research, rules, alarms, display, backup }[
            page
          ]()}
          {page !== "ai" && trial}
        </fieldset>
      </div>
      <dialog
        ref={sheet}
        onCancel={close}
        aria-label={pop}
        onClick={(e) => {
          if (e.target === sheet.current) close();
        }}
      >
        <div className="dlghead between">
          <h2>{pop}</h2>
          <button className="iconbtn" aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        <div className="dlgbody">
          {pop === "切换设置页面" && <p>“{current[1]}”中还有未保存的修改。</p>}
          {pop === "恢复本页默认设置" && (
            <p>
              仅恢复“{current[1]}”的默认值，保存后生效。已保存的密钥可单独清除。
            </p>
          )}
          {pop === "恢复个人偏好" && (
            <p>
              将当前浏览器的研究、策略、提醒和显示偏好恢复默认。此操作保留已保存的研究。
            </p>
          )}
          {pop === "清除密钥" && (
            <p>
              保存设置后将删除 {factoryVendor.name} 的凭据，并切回本地模型。
            </p>
          )}
          {pop === "搜索设置" && (
            <>
              <input
                aria-label="搜索设置"
                className="control"
                autoFocus
                placeholder="输入模型、密钥、行情、权重等"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {categories
                .filter(([, name, , words]) =>
                  (name + words)
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
                )
                .map(([id, name, Icon]) => (
                  <button key={id} className="quicklink" onClick={() => go(id)}>
                    <Icon size={17} />
                    {name}
                  </button>
                ))}
            </>
          )}
          {pop === "盘后更新计划" && (
            <div>
              {kv("检查时间", plan)}
              {kv("行情", "BaoStock")}
              {kv("财报增量", f.reports ? "已开启" : "已关闭")}
              {kv("公司公告", f.notices ? "按需读取" : "已关闭")}
            </div>
          )}
          {pop === "任务分配预览" && (
            <div>
              {tasks.map((t) => kv(taskNames[t], taskLabel(a, t)))}
              {kv("筛选、排名与行情计算", "本地计算引擎")}
            </div>
          )}
          {pop === "将发送哪些内容" && (
            <>
              {items(
                ...tasks.map((t, i) => {
                  const dest = route(a, t).vendor;
                  return row(
                    taskNames[t],
                    dest
                      ? dataScope[i] + " 发送到 " + a.profiles[dest].url
                      : "在本机处理，不发送到云端。",
                    badge(dest ? "云端" : "本地", dest ? "" : "off"),
                  );
                }),
              )}
              {note(
                "不会自动附带完整名单、历史对话、持仓或交易记录。连接测试仅使用固定小样例。",
              )}
            </>
          )}
        </div>
        <div className="dlgfoot">
          {pop === "切换设置页面" ? (
            <>
              {button("留在本页", close, "btn")}
              {button(
                "放弃并切换",
                () => {
                  undo();
                  change(next);
                },
                "btn",
              )}
              {button("保存并切换", () => run(false, next), "btn primary")}
            </>
          ) : pop.startsWith("恢复") ? (
            <>
              {button("取消", close, "btn")}
              {confirm}
            </>
          ) : pop === "清除密钥" ? (
            <>
              {button("取消", close, "btn")}
              {button(
                "清除并切回本地",
                () => {
                  clear();
                  key("");
                  model({
                    source: "local",
                    routes: initialRoutes,
                    profiles: saved.ai.profiles,
                  });
                },
                "btn primary",
              )}
            </>
          ) : (
            <>
              {pop === "任务分配预览" && privacy}
              {button("知道了", close, "btn primary")}
            </>
          )}
        </div>
      </dialog>
    </main>
  );
}
