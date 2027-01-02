import React, { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  ChevronDown,
  CalendarDays,
  X,
  ChevronLeft,
  Search,
  Check,
  Sparkles,
} from "lucide-react";
import {
  Bar,
  Day,
  Query,
  Security,
  Sort,
  codeText,
  simulated,
  fresh,
  signed,
  tone,
  namedCompanies,
  peerReference,
  parseQuestion,
  summary,
  results,
  sorted,
  studyStocks,
  sec,
} from "./research";

import type { Report } from "./Reports";
import { prefs, route, Config, Task } from "./preferences";
export const nav = [
  ["market", "市场总览"],
  ["screen", "智能选股"],
  ["stock", "个股研究"],
  ["compare", "多股对比"],
  ["lab", "策略研究"],
  ["track", "我的跟踪"],
];
export const pages = [...nav.map((x) => x[0]), "sector"];
export type Panel = { kind: string; id?: string; index?: number };
export type Save = {
  id: string;
  name: string;
  date: string;
  demo: boolean;
  query?: Query;
  ids?: string[];
  watch?: {
    low: number;
    high: number;
    event?: string;
    published?: string;
    url?: string;
  };
  prices: Record<string, number>;
};
export type Dates = {
  config: Config;
  allowAuto: boolean;
  reportsVersion?: string;
  assistant?: { available: boolean; name: string };
  history: string[];
  recent: string[];
  demo: string[];
  update: { running: boolean; message: string; auto: boolean };
};
export function windowFor(d: string, dates: Dates) {
  return dates.demo.includes(d)
    ? "demo"
    : dates.recent.includes(d)
      ? "recent"
      : "history";
}
const cache = new Map<string, Promise<Day>>();
export function clearReportCache() {
  cache.clear();
}
export function getDay(d: string) {
  if (!cache.has(d))
    cache.set(
      d,
      fetch("/api/day/" + d).then((r) => {
        if (!r.ok) throw Error("行情读取失败");
        return r.json();
      }),
    );
  if (cache.size > 16) cache.delete(cache.keys().next().value!);
  return cache.get(d)!;
}
export function useWork(
  d: Day,
  dates: Dates,
  onDate: (d: string) => void,
  refresh: (manual?: boolean) => void,
) {
  const demo = simulated(d),
    source = windowFor(d.date, dates),
    options = dates[source];
  const [settings, setSettings] = useState(location.hash === "#settings");
  const [page, setPage] = useState(
    location.hash === "#settings"
      ? prefs.research.landing
      : location.hash.slice(1) || prefs.research.landing,
  );
  const canUse = (task: Task) =>
    !!route(dates.config.ai, task).vendor || !!dates.assistant?.available;
  const [panel, setPanel] = useState<Panel>({ kind: "" });
  const [q, setQ] = useState<Query>(() => fresh(demo));
  const [active, setActive] = useState(
    () =>
      d.stocks.find(
        (s) => s.code === new URLSearchParams(location.search).get("code"),
      )?.code ||
      results(d, fresh(demo)).rows.find((s) => s.stage === "上行回调")?.code ||
      d.stocks[0].code,
  );
  const [mode, setMode] = useState(prefs.research.start),
    [view, setView] = useState(0),
    [stockTab, setStockTab] = useState(0);
  const [sort, setSort] = useState<Sort>("original"),
    [asc, setAsc] = useState(false);
  const [industry, setIndustry] = useState(d.sectors[0].id);
  const [from, setFrom] = useState("market");
  const [unparsed, setUnparsed] = useState<{
    query: Query | null;
    ignored: string[];
  } | null>(null);
  const [candidates, setCandidates] = useState<{
    stocks: Security[];
    text: string;
  }>();
  const [stockQuestion, setStockQuestion] = useState("");
  const [prior, setPrior] = useState<Query | null>(null);
  const [origin, setOrigin] = useState<{
    query: Query;
    selected: string[];
    sort: Sort;
    asc: boolean;
    view: number;
    mode: number;
  } | null>(null);
  const [chosen, setChosen] = useState<string[]>(() =>
    results(d, fresh(demo))
      .rows.slice(0, 3)
      .map((s) => s.code),
  );
  const [basket, setBasket] = useState<string[]>([]);
  const [saved, setSaved] = useState<Save[]>(() =>
    JSON.parse(localStorage.getItem("qp-saved-v2") || "[]"),
  );
  const [financial, setFinancial] = useState<{
    id: string;
    data: Report | null;
  }>();
  const reportId = d.date + "/" + active;
  useEffect(() => {
    if (page !== "stock" || demo) return;
    let alive = true;
    fetch("/api/financials/" + reportId)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => alive && setFinancial({ id: reportId, data }))
      .catch(() => alive && setFinancial({ id: reportId, data: null }));
    return () => {
      alive = false;
    };
  }, [page, reportId, dates.reportsVersion]);
  const [savedId, setSavedId] = useState("");
  const [tip, setTip] = useState("");
  const [previous, setPrevious] = useState<Day>();
  const map = new Map(studyStocks(d, q).map((s) => [s.code, s]));
  const stock = map.get(active) ?? d.stocks[0];
  const sector = d.sectors.find((s) => s.id === industry) || d.sectors[0];
  const result = results(d, q);
  const ordered = sorted(result.rows, q, sort, asc);
  const picked = result.rows.filter((s) => chosen.includes(s.code));
  const personal = saved.filter(
    (s) => s.demo === demo && options.includes(s.date),
  );
  useEffect(() => {
    localStorage.setItem("qp-saved-v2", JSON.stringify(saved));
  }, [saved]);
  useEffect(() => {
    setPrior(null);
    setUnparsed(null);
    setStockQuestion("");
    setPrevious(undefined);
    let alive = true;
    if (options.includes(d.previous))
      getDay(d.previous).then((v) => alive && setPrevious(v));
    return () => {
      alive = false;
    };
  }, [d]);
  useEffect(() => {
    if (tip) {
      const timer = setTimeout(() => setTip(""), 2900);
      return () => clearTimeout(timer);
    }
  }, [tip]);
  useEffect(() => {
    const fn = () => {
      const site = location.hash.slice(1);
      setSettings(site === "settings");
      if (site !== "settings") setPage(site || prefs.research.landing);
      setPanel({ kind: "" });
      scrollTo(0, 0);
    };
    const key = (e: KeyboardEvent) => {
      if (location.hash === "#settings") return;
      if (e.key === "Escape") close();
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        open("search");
      }
    };
    addEventListener("hashchange", fn);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("hashchange", fn);
      removeEventListener("keydown", key);
    };
  }, []);
  function close() {
    setUnparsed(null);
    setPanel({ kind: "" });
  }
  function open(kind: string, id?: string, index?: number) {
    setPanel({ kind, id, index });
  }
  function go(t: string) {
    location.hash = t;
    setSettings(t === "settings");
    if (t !== "settings") setPage(t);
    close();
    scrollTo(0, 0);
  }
  useEffect(() => {
    const link = new URL(location.href);
    if (page === "stock") link.searchParams.set("code", active);
    else link.searchParams.delete("code");
    history.replaceState(null, "", link);
  }, [page, active]);
  function inspect(code: string, tab = 0, question = "") {
    if (!map.has(code)) return setTip("此证券在当前日期没有记录");
    if (page !== "stock") setFrom(page);
    setActive(code);
    setStockQuestion(question);
    setStockTab(tab);
    go("stock");
  }
  function industryPage(id: string) {
    setIndustry(id);
    go("sector");
  }
  function apply(next: Query, diff = true) {
    setUnparsed(null);
    setPrior(diff ? q : null);
    setQ(next);
    close();
  }
  function remember() {
    if (!origin)
      setOrigin({ query: q, selected: chosen, sort, asc, view, mode });
  }
  function restore() {
    if (!origin) return;
    apply(origin.query, false);
    setChosen(origin.selected);
    setSort(origin.sort);
    setAsc(origin.asc);
    setView(origin.view);
    setMode(origin.mode);
    setOrigin(null);
  }
  function reset(next: Query = fresh(demo)) {
    setOrigin(null);
    apply(next, false);
    setMode(prefs.research.start);
    setView(0);
    setSort("original");
    setChosen(
      results(d, next)
        .rows.slice(0, 3)
        .map((s) => s.code),
    );
  }
  function execute(next: Query) {
    if (next.subset && !next.subset.length)
      return setTip("引用范围为空，请先勾选或调整条件");
    if (page === "screen") apply(next);
    else reset(next);
    go("screen");
  }
  function study(code: string, text: string) {
    const tab = /利润|回款|现金流|财报|经营|估值|市盈率/.test(text)
      ? 1
      : /概率榜|模型|三日盈利|预测/.test(text)
        ? 3
        : /公告|事件/.test(text)
          ? 2
          : 0;
    return inspect(
      code,
      tab,
      /为什么|为何|下跌|上涨|大涨|大跌|异动|涨跌/.test(text) ? text : "",
    );
  }
  function ask(text: string) {
    text = text.trim();
    setUnparsed(null);
    const named = namedCompanies(text, d.stocks);
    if (named.length > 1) {
      if (/比较|对比/.test(text)) return compare(named);
      setCandidates({ stocks: named, text });
      return open("chooseCompany");
    }
    const byPeer =
      named.length === 1 && !!peerReference(text, named[0]).peerScope;
    if (named.length === 1 && !byPeer) return study(named[0].code, text);
    if (!byPeer && /(?:^|\D)\d{6}(?!\d)|QP\d{3}/i.test(text))
      return setTip("当前日期未找到这个代码，请核对公司或切换数据集");
    if (
      /为什么|为何|异动|情景|利润|回款|概率榜|模型|三日盈利|今天.*(?:上涨|下跌)/.test(
        text,
      ) &&
      !/筛选|哪些|列出|找出|其中/.test(text)
    ) {
      if (!map.has(active)) return open("search");
      return study(active, text);
    }
    const base = page === "screen" ? q : { ...fresh(demo), rules: [] };
    const parsed = parseQuestion(
      text,
      d,
      base,
      picked.map((s) => s.code),
      ordered.map((s) => s.code),
      named[0] ?? map.get(active),
    );
    if (parsed.ignored.length || !parsed.query) {
      setUnparsed({
        ...parsed,
        ignored: parsed.ignored.length ? parsed.ignored : [text || "空白问句"],
      });
      return;
    }
    execute(parsed.query);
  }
  function compare(list: Security[]) {
    if (list.length < 2 || list.length > 6)
      return setTip("请选择 2 至 6 家公司进行同屏比较");
    setBasket(list.map((s) => s.code));
    go("compare");
  }
  function save(name: string, kind: string, watch?: Save["watch"]) {
    const ids =
      kind === "watch"
        ? [stock.code]
        : page === "compare"
          ? basket
          : picked.map((s) => s.code);
    if (!ids.length && kind !== "rules") return setTip("请先勾选公司");
    const item: Save = {
      id: String(Date.now()),
      date: d.date,
      demo,
      name,
      prices: Object.fromEntries(ids.map((id) => [id, map.get(id)!.close])),
    };
    let added: Save[] = [];
    if (kind === "both" || kind === "rules") added.push({ ...item, query: q });
    if (kind !== "rules")
      added.push({ ...item, id: item.id + "f", ids, watch });
    setSaved([...added, ...saved]);
    setSavedId(added[0].id);
    go("track");
    setTip("已保存到本浏览器");
  }
  return {
    d,
    dates,
    source,
    refresh,
    options,
    demo,
    onDate,
    previous: previous?.date === d.previous ? previous : undefined,
    origin,
    remember,
    restore,
    active,
    page,
    settings,
    canUse,
    go,
    open,
    close,
    panel,
    q,
    apply,
    reset,
    prior,
    candidates,
    study,
    unparsed,
    setUnparsed,
    execute,
    stockQuestion,
    report: financial?.id === reportId ? financial.data : undefined,
    mode,
    setMode,
    view,
    setView,
    stock,
    stockTab,
    setStockTab,
    sector,
    industryPage,
    from,
    inspect,
    sort,
    asc,
    setSort,
    setAsc,
    ordered,
    result,
    chosen,
    setChosen,
    picked,
    compare,
    basket,
    setBasket,
    map,
    tip,
    setTip,
    ask,
    save,
    personal,
    saved,
    setSaved,
    savedId,
    setSavedId,
  };
}
export type Work = ReturnType<typeof useWork>;
export type Props = { w: Work };
export const Ai = () => (
  <img src="/assistant.svg" width={21} height={21} alt="" />
);
export function DateBtn({ w }: Props) {
  return (
    <button className="date row" onClick={() => w.open("date")}>
      <CalendarDays size={15} />
      {w.d.date.replaceAll("-", ".")} 周
      {"日一二三四五六"[new Date(w.d.date + "T12:00:00").getDay()]}
      <ChevronDown size={14} />
    </button>
  );
}
export const Link = ({
  children,
  onClick,
  gray = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  gray?: boolean;
}) => (
  <button className={"link " + (gray ? "gray" : "")} onClick={onClick}>
    {children}
    <ChevronRight size={14} />
  </button>
);
export const Seg = ({
  labels,
  idx,
  set,
  tabs = false,
}: {
  labels: React.ReactNode[];
  idx: number;
  set: (i: number) => void;
  tabs?: boolean;
}) => (
  <div className={tabs ? "tabs" : "seg"}>
    {labels.map((t, i) => (
      <button
        key={i}
        className={i === idx ? "active" : ""}
        onClick={() => set(i)}
      >
        {t}
      </button>
    ))}
  </div>
);
export function Ask({
  w,
  text,
  compact = false,
  label = "智能选股",
}: Props & { text: string; compact?: boolean; label?: string }) {
  const [value, set] = useState(text);
  useEffect(() => set(text), [text]);
  return (
    <>
      <form
        className={"bigask " + (compact ? "compactAsk" : "")}
        onSubmit={(e) => {
          e.preventDefault();
          w.ask(value);
        }}
      >
        <Ai />
        <input
          aria-label="研究问题"
          placeholder="输入股票名称、代码或选股条件"
          value={value}
          onChange={(e) => {
            w.setUnparsed(null);
            set(e.target.value);
          }}
        />
        {w.canUse("interpret") && (
          <button
            type="button"
            className="modelButton"
            title={
              "生成结构化条件预览 · " +
              route(w.dates.config.ai, "interpret").name
            }
            disabled={!value.trim()}
            onClick={() => w.open("intent", value.trim())}
          >
            <Sparkles size={15} />
            模型理解
          </button>
        )}
        <button className="btn primary">
          {label}
          <ArrowUpRight size={17} />
        </button>
      </form>
      <ParseNotice w={w} />
    </>
  );
}
function ParseNotice({ w }: Props) {
  const draft = w.unparsed;
  if (!draft) return null;
  const { query, ignored } = draft;
  return (
    <div className="parseNotice" role="status">
      <div className="grow">
        <b>暂未支持 · {ignored.join("、")}</b>
        <div className="f13 mt4">
          {query
            ? "可识别条件　" +
              [
                w.d.sectors.find((s) => s.id === query.industry)?.name,
                summary(query),
              ]
                .filter(Boolean)
                .join(" · ")
            : "请调整问句或使用条件选股。"}{" "}
          当前结果保持不变。
        </div>
      </div>
      {query && (
        <button
          type="button"
          className="btn small"
          onClick={() => w.execute(query)}
        >
          仅执行已识别条件
        </button>
      )}
      <button
        aria-label="关闭解析提示"
        type="button"
        className="icoBtn"
        onClick={() => w.setUnparsed(null)}
      >
        <X size={16} />
      </button>
    </div>
  );
}
export function Modal({
  title,
  children,
  close,
  drawer = false,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  drawer?: boolean;
  wide?: boolean;
}) {
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <div
      className="shade"
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section
        className={"modal " + (drawer ? "drawer" : wide ? "wide" : "")}
        role="dialog"
        aria-modal="true"
      >
        <div className="cardhead">
          <h2>{title}</h2>
          <button className="icoBtn" aria-label="关闭" onClick={close}>
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function SearchBox({ w }: Props) {
  const [t, set] = useState("");
  const list = t
    ? w.d.stocks
        .filter(
          (s) =>
            s.code.includes(t) ||
            s.name.includes(t) ||
            s.name.toLowerCase().includes(t.toLowerCase()),
        )
        .slice(0, 12)
    : [
        w.stock,
        ...w.d.stocks
          .filter((s) => s.trend && s.trend <= 8 && s !== w.stock)
          .sort((a, b) => a.trend! - b.trend!),
      ];
  return (
    <>
      <form
        className="searchrow"
        onSubmit={(e) => {
          e.preventDefault();
          list.length === 1 ? w.inspect(list[0].code) : w.ask(t);
        }}
      >
        <Search size={18} />
        <input
          autoFocus
          placeholder="公司简称、代码或研究问题"
          value={t}
          onChange={(e) => {
            w.setUnparsed(null);
            set(e.target.value);
          }}
        />
        <button className="blue">搜索</button>
      </form>
      <ParseNotice w={w} />
      <p className="note mt12">
        {t ? "搜索结果" : "当前公司与趋势榜"} · {w.d.date}
      </p>
      {list.map((s) => (
        <button
          key={s.code}
          className="watchrow"
          onClick={() => w.inspect(s.code)}
        >
          <b>{s.name}</b>
          <small className="muted">{codeText(s.code)}</small>
          <span className="grow muted">{sec(w.d, s)?.name}</span>
          <b className={tone(s.r1)}>{signed(s.r1)}</b>
        </button>
      ))}
      {!list.length && (
        <button onClick={() => w.ask(t)} className="btn tinted mt12">
          作为问题进行研究
        </button>
      )}
    </>
  );
}
export function getBars(d: string, codes: string[]) {
  return fetch(
    "/api/bars/" + d + "?codes=" + encodeURIComponent(codes.join(",")),
  ).then((r) => r.json()) as Promise<Record<string, Bar[]>>;
}
export function useBars(d: string, codes: string[]) {
  const [data, set] = useState<Record<string, Bar[]>>({});
  const key = codes.join(",");
  useEffect(() => {
    let live = true;
    set({});
    if (key) getBars(d, codes).then((v) => live && set(v));
    return () => {
      live = false;
    };
  }, [key, d]);
  return data;
}
export const SmallName = ({ w, s }: Props & { s: Security }) => (
  <button className="left" onClick={() => w.inspect(s.code)}>
    <b>{s.name}</b>
    {prefs.display.code && (
      <div className="f12 hint num">{codeText(s.code)}</div>
    )}
  </button>
);
export const Change = ({ x }: { x: number | null }) => (
  <span className={"medium num " + tone(x)}>{signed(x)}</span>
);
export const Choice = ({
  title,
  desc,
  click,
  current = false,
}: {
  title: string;
  desc: string;
  click: () => void;
  current?: boolean;
}) => (
  <button className={"choice " + (current ? "current" : "")} onClick={click}>
    <div className="grow">
      <b>{title}</b>
      <div className="muted f13 mt4">{desc}</div>
    </div>
    {current ? <Check size={16} /> : <ChevronRight size={16} />}
  </button>
);
export const Empty = ({ children }: { children: React.ReactNode }) => (
  <div className="empty">{children}</div>
);
export const backLink = (w: Work) => (
  <button className="link gray" onClick={() => w.go(w.from)}>
    <ChevronLeft size={14} />
    返回{nav.find((a) => a[0] === w.from)?.[1] || "行业研究"}
  </button>
);
