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
  toQuery,
  results,
  sorted,
  sec,
} from "./research";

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
  watch?: { low: number; high: number; event?: string };
  prices: Record<string, number>;
};
type Dates = { history: string[]; demo: string[] };
const cache = new Map<string, Promise<Day>>();
export function getDay(d: string) {
  if (!cache.has(d))
    cache.set(
      d,
      fetch("/api/day/" + d).then((r) => {
        if (!r.ok) throw Error("行情读取失败");
        return r.json();
      }),
    );
  return cache.get(d)!;
}
export function useWork(d: Day, dates: Dates, onDate: (d: string) => void) {
  const demo = simulated(d),
    options = demo ? dates.demo : dates.history;
  const [page, setPage] = useState(location.hash.slice(1) || "market");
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
  const [mode, setMode] = useState(0),
    [view, setView] = useState(0),
    [stockTab, setStockTab] = useState(0);
  const [sort, setSort] = useState<Sort>("original"),
    [asc, setAsc] = useState(false);
  const [industry, setIndustry] = useState(d.sectors[0].id);
  const [from, setFrom] = useState("market");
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
  const [savedId, setSavedId] = useState("");
  const [tip, setTip] = useState("");
  const [previous, setPrevious] = useState<Day>();
  const map = new Map(d.stocks.map((s) => [s.code, s]));
  const stock = map.get(active) ?? d.stocks[0];
  const sector = d.sectors.find((s) => s.id === industry) || d.sectors[0];
  const result = results(d, q);
  const ordered = sorted(result.rows, q, sort, asc);
  const picked = result.rows.filter((s) => chosen.includes(s.code));
  const personal = saved.filter((s) => s.demo === demo);
  useEffect(() => {
    localStorage.setItem("qp-saved-v2", JSON.stringify(saved));
  }, [saved]);
  useEffect(() => {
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
      setPage(location.hash.slice(1) || "market");
      setPanel({ kind: "" });
      scrollTo(0, 0);
    };
    const key = (e: KeyboardEvent) => {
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
    setPanel({ kind: "" });
  }
  function open(kind: string, id?: string, index?: number) {
    setPanel({ kind, id, index });
  }
  function go(t: string) {
    location.hash = t;
    setPage(t);
    close();
    scrollTo(0, 0);
  }
  function inspect(code: string, tab = 0) {
    if (!map.has(code)) return setTip("此证券在当前日期没有记录");
    if (page !== "stock") setFrom(page);
    setActive(code);
    setStockTab(tab);
    go("stock");
  }
  function industryPage(id: string) {
    setIndustry(id);
    go("sector");
  }
  function apply(next: Query, diff = true) {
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
    setMode(0);
    setView(0);
    setSort("original");
    setChosen(
      results(d, next)
        .rows.slice(0, 3)
        .map((s) => s.code),
    );
  }
  function ask(text: string) {
    text = text.trim();
    const found = d.stocks.find((s) =>
      [s.name, codeText(s.code), s.code].some(
        (k) => k.toLowerCase() === text.toLowerCase(),
      ),
    );
    if (found) return inspect(found.code);
    if (/利润|回款|为什么现金流/.test(text)) return inspect(stock.code, 1);
    if (/概率榜|模型|三日盈利/.test(text)) return inspect(stock.code, 3);
    if (/为什么|异动|情景/.test(text)) return inspect(stock.code);
    if (page === "screen" && text === q.text)
      return setTip("继续沿用当前可编辑条件");
    if (!demo && /经营规模|年报|现金流|中标|营业收入|直接事件/.test(text))
      return open("missing");
    const next = toQuery(
      text,
      d,
      page === "screen" ? q : fresh(demo),
      picked.map((s) => s.code),
      ordered.map((s) => s.code),
    );
    if (!next)
      return setTip("未识别完整条件，可输入股票全名、代码或选择下方例句");
    if (next.subset && !next.subset.length)
      return setTip("引用范围为空，请先勾选或调整条件");
    if (page === "screen") apply(next);
    else reset(next);
    go("screen");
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
    options,
    demo,
    onDate,
    previous,
    origin,
    remember,
    restore,
    active,
    page,
    go,
    open,
    close,
    panel,
    q,
    apply,
    reset,
    prior,
    setPrior,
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
        onChange={(e) => set(e.target.value)}
      />
      <button className="btn primary">
        {label}
        <ArrowUpRight size={17} />
      </button>
    </form>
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
          list[0] ? w.inspect(list[0].code) : w.ask(t);
        }}
      >
        <Search size={18} />
        <input
          autoFocus
          placeholder="公司简称、代码或研究问题"
          value={t}
          onChange={(e) => set(e.target.value)}
        />
        <button className="blue">搜索</button>
      </form>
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
    <div className="f12 hint num">{codeText(s.code)}</div>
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
