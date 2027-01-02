import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Settings as Gear,
  Bell,
  Search,
  Database,
  Check,
  ChevronRight,
} from "lucide-react";
import { Day, fresh, summary, methodLabel, signed, fmt, sec } from "./research";
import {
  useWork,
  clearReportCache,
  Dates,
  windowFor,
  nav,
  Props,
  getDay,
  SearchBox,
  Ask,
  Modal,
  Choice,
  Link,
  Empty,
} from "./common";
import { Market, SectorPage, Strength } from "./Market";
import { Scope, Screen, Editor, Proof, DiffPanel, BoardDetail } from "./Screen";
import { Stock, Pair } from "./Stock";
import { Compare, Lab, Tracking } from "./Workspace";
import { Chart } from "./Charts";
import { AssistantPanel } from "./Assistant";
import "./base.css";
import "./work.css";
import { Alerts } from "./Alerts";
import { Settings } from "./Settings";
import { prefs } from "./preferences";
import "./settings.css";

function Panels({ w }: Props) {
  const {
    panel: { kind, id },
    d,
    stock: s,
    close,
    open,
  } = w;
  const [name, set] = useState("");
  const model = (
    <>
      <p>
        次日方向预测收盘是否上涨。三日 V1
        衡量次日开盘试买、持有三个交易日后的扣费表现。两者独立评估，当前没有已训练的模型。
      </p>
      {w.demo && (
        <>
          <div className="rule" />
          <h3>示意数据 · 16 只候选中的原始前三</h3>
          {[
            ["QP003", "61.2%", "57.0%", "入选"],
            ["QP001", "53.6%", "49.4%", "未入选"],
            ["QP002", "53.1%", "48.9%", "未入选"],
          ].map(([c, p, v, r]) => (
            <button
              key={c}
              className="watchrow"
              onClick={() => w.inspect(c, 3)}
            >
              <b>{w.map.get(c)?.name}</b>
              <span className="grow">
                {p} → {v}
              </span>
              {r}
            </button>
          ))}
          <p className="note mt16">
            p ≥ 52%、预期净收益 ≥ 0.30%、预算可覆盖一手才进入候选。候选满 10
            只才校准原始前三。示例校准 −4.2 个百分点，低于 50% 不递补。
          </p>
        </>
      )}
    </>
  );
  if (!kind) return null;
  if (kind === "intent" || kind === "explain")
    return <AssistantPanel key={kind + w.d.date + w.panel.id} w={w} />;
  if (kind === "boards") return <BoardDetail w={w} />;
  if (kind === "scope") return <Scope w={w} />;
  if (kind === "rule") return <Editor w={w} />;
  if (kind === "proof") return <Proof w={w} />;
  if (kind === "diff" || kind === "dateDiff") return <DiffPanel w={w} />;
  const ix = d.indices.find((i) => i.code === id);
  const dateChoice = (date: string) => {
    w.onDate(date);
    w.close();
  };
  const latest = w.dates.recent.at(-1);
  const sync = w.dates.update;
  const setChoices = (
    <div className="col gap10">
      <Choice
        title="盘后行情 · 沪深 A 股"
        desc={
          latest
            ? "最近收盘 " +
              latest +
              " · 已开放 " +
              w.dates.recent.length +
              " 个交易日"
            : "尚未导入，点击开始同步"
        }
        current={w.source === "recent"}
        click={() => (latest ? dateChoice(latest) : w.refresh())}
      />
      <Choice
        title="历史回放 · 2025 年 12 月"
        desc={
          w.dates.history.length
            ? "BaoStock · 2025.12.11 至 12.19 · 7 个交易日"
            : "数据窗口尚在准备"
        }
        current={w.source === "history"}
        click={() =>
          w.dates.history.length
            ? dateChoice(w.dates.history[1])
            : w.setTip("正在准备历史行情")
        }
      />
      <Choice
        title="评审示例 · 复现 0.1 反馈"
        desc="虚构公司 · 保留 70% → 60% 及同行营收、财报和事件样例"
        current={w.demo}
        click={() => dateChoice(w.dates.demo[1])}
      />
    </div>
  );
  const modal = (title: string, children: React.ReactNode, wide = false) => (
    <Modal title={title} close={close} wide={wide}>
      {children}
    </Modal>
  );
  switch (kind) {
    case "alerts":
      return modal(
        "跟踪提醒",
        <>
          <Alerts w={w} />
          <div className="modalactions">
            <button className="btn" onClick={() => w.go("track")}>
              我的跟踪
            </button>
          </div>
        </>,
      );
    case "chooseCompany":
      return modal(
        "选择这次要研究的公司",
        <div className="col gap10">
          <p className="muted f13 mb16">{w.candidates?.text}</p>
          {w.candidates?.stocks.map((c) => (
            <Choice
              key={c.code}
              title={c.name}
              desc={c.code + " · " + signed(c.r1)}
              click={() => w.study(c.code, w.candidates!.text)}
            />
          ))}
        </div>,
      );
    case "search":
      return modal("搜索公司或研究问题", <SearchBox w={w} />);
    case "date":
      return modal(
        "切换研究日",
        <>
          <div className="col gap10">
            {w.options
              .slice()
              .reverse()
              .map((date) => (
                <button
                  key={date}
                  className={"choice " + (date === d.date ? "current" : "")}
                  onClick={() => dateChoice(date)}
                >
                  {date}
                  <span className="grow muted">
                    {date === latest ? "最近收盘" : "收盘"}
                  </span>
                  {date === d.date && <Check size={16} />}
                </button>
              ))}
          </div>
          <button className="link mt16" onClick={() => open("sources")}>
            切换数据集
          </button>
        </>,
      );
    case "sources":
      return modal(
        "行情更新与数据来源",
        <>
          <div className="paper split mb16 wrap">
            <div className="grow">
              <b>
                {sync.running
                  ? "正在更新"
                  : sync.auto
                    ? "盘后自动更新"
                    : "手动更新"}
              </b>
              <div className="note">
                {sync.message ||
                  (sync.auto
                    ? "本地服务运行时，每日 " +
                      w.dates.config.feed.time +
                      " 检查行情" +
                      (w.dates.config.feed.reports ? "和财报" : "") +
                      "，启动后补查。"
                    : "自动更新已关闭")}
              </div>
            </div>
            <button
              className="btn primary"
              onClick={() => w.refresh()}
              disabled={sync.running}
            >
              {sync.running ? "更新中" : "检查更新"}
            </button>
          </div>
          {setChoices}
          <div className="rule" />
          <p>
            {w.demo
              ? "当前为虚构数据。行业统计和榜单原名次采用评审示例，列表仅含节选，数据与历史行情隔离。"
              : "沪深普通 A 股日线，已排除存托凭证。使用证监会行业分类（资料日期 " +
                d.classification +
                "）。本日 " +
                d.stocks.length +
                " 条记录，趋势和动量同池 " +
                d.stocks.filter((t) => t.trend != null).length +
                " 家。"}
          </p>
          <p className="mt12">
            行业分位由相对强度、跑赢成员占比、成交活跃度和五日跑赢天数按
            35%、30%、20%、15% 合成，再取行业间分位。有效成员不少于 10
            家、覆盖不低于 90%。红格跑赢，绿格跑输。
          </p>
          <p className="note mt16">
            盘后行情与历史回放分别使用连续交易日，不跨缺口拼接。可比价格以研究日为锚，指数小图展示近期日收盘。证券停牌不计当日广度。财务摘要和公司公告来自东方财富数据中心，仅使用截至研究日可见的记录。
          </p>
          <a
            className="row mt16"
            href="https://baostock.com/mainContent?file=pythonAPI.md"
            target="_blank"
            rel="noreferrer"
          >
            BaoStock 数据说明 <ChevronRight size={15} />
          </a>
        </>,
      );
    case "industryList":
      return modal("可排名行业 · 综合强度", <Strength w={w} all />, true);
    case "index":
      return ix
        ? modal(
            ix.name + " · 近期收盘",
            <>
              <h2>
                {fmt(ix.value)}　{signed(ix.change)}
              </h2>
              <Chart
                height={240}
                option={{
                  grid: { left: 60, right: 20, bottom: 20, top: 20 },
                  xAxis: { type: "category", show: false },
                  yAxis: { type: "value", scale: true },
                  series: [{ type: "line", data: ix.path, symbol: "none" }],
                }}
              />
              <p className="note">
                截至 {d.date} · 最近 {ix.path.length} 个交易日
              </p>
            </>,
          )
        : null;
    case "breadth":
      return modal(
        "沪深市场广度",
        <>
          {d.breadth.map((t) => (
            <div className="mt16" key={t.date}>
              <div className="split">
                <b>{t.date}</b>
                <span>
                  上涨 {t.up}　平盘 {t.count - t.up - t.down}　下跌 {t.down}
                  　占比 {fmt((t.up / t.count) * 100, 1)}%
                </span>
              </div>
              <div className="breadth">
                <i style={{ flex: t.up, background: "#f56565" }} />
                <i
                  style={{
                    flex: t.count - t.down - t.up,
                    background: "#bdc6d6",
                  }}
                />
                <i style={{ flex: t.down, background: "#22b68c" }} />
              </div>
            </div>
          ))}
        </>,
      );
    case "models":
      return modal("两种预测目标", model);
    case "missing":
      return modal(
        "当前数据缺少所需资料",
        <>
          <p className="mb16">
            该方法需要对应的结构化资料。真实公司公告可在个股页查看，事件阶段全市场筛选暂限评审示例。
          </p>
          {setChoices}
        </>,
      );
    case "fixed":
    case "save": {
      const title =
        name.trim() ||
        (w.q.methods.length
          ? w.q.methods
              .map((m) => methodLabel(w.q, m))
              .join(w.q.union ? " ∪ " : " ∩ ")
          : summary(w.q));
      return modal(
        "保存研究",
        <>
          <input
            type="text"
            placeholder={title}
            value={name}
            maxLength={36}
            aria-label="研究名称"
            onChange={(e) => set(e.target.value)}
          />
          <div className="col gap10 mt16">
            {kind === "save" && (
              <Choice
                title="保存条件"
                desc="跨日按原条件重新筛选，比较新增、留存、移出。"
                click={() => w.save(title, "rules")}
              />
            )}
            <Choice
              title="固定名单"
              desc={
                "跟踪当前 " +
                (w.page === "compare" ? w.basket.length : w.picked.length) +
                " 家，重算时不替换成员。"
              }
              click={() => w.save(name || d.date + " · 观察名单", "fixed")}
            />
            {kind === "save" && (
              <Choice
                title="同时保存"
                desc="条件与固定成员独立更新。"
                click={() => w.save(title, "both")}
              />
            )}
          </div>
        </>,
      );
    }
    case "ask":
      return modal(
        "继续研究 · " + s.name,
        <>
          <Ask w={w} text="" compact label="提问" />
          <div className="col gap10 mt16">
            <Choice
              title="利润增长，现金流为什么没跟上？"
              desc="核对同报告期财务数据"
              click={() => {
                w.setStockTab(1);
                close();
              }}
            />
            <Choice
              title="今天的涨跌和板块同步吗？"
              desc="查看个股、行业和市场的同日对照"
              click={() => open("move")}
            />
            <Choice
              title="为什么有趋势信号却没进入概率榜？"
              desc="查看目标与范围"
              click={() => {
                w.setStockTab(3);
                close();
              }}
            />
            <Choice
              title="在这个行业内重新选股"
              desc="查看同行趋势榜，保留个股入口"
              click={() => {
                w.reset({
                  ...fresh(w.demo),
                  industry: s.sector || "",
                  local: true,
                  rules: [],
                  methods: ["trend"],
                  text: "行业内趋势前" + prefs.rules.trend,
                });
                w.go("screen");
              }}
            />
          </div>
        </>,
        true,
      );
    case "move":
      return modal(
        s.name + " · 异动对照",
        <>
          <Pair t="今日个股" v={signed(s.r1)} />
          <Pair t="所属行业中位数" v={signed(sec(d, s)?.median)} />
          <Pair t="全市场中位数" v={signed(d.breadth.at(-1)?.median)} />
          <Pair t="量 / 此前 5 日中位" v={fmt(s.volRatio) + "%"} />
          <p className="mt20">
            {s.event
              ? "有直接事项进入" + s.event + "阶段，仍需核实对业绩的实际影响。"
              : "当前未核实直接事件，尚无足够证据将价格变化归因于消息。"}
          </p>
        </>,
      );
    case "event":
      return modal(
        "事项进展 · " + s.name,
        <>
          <p>{s.event} · 模拟公告</p>
          {s.code === "QP001" ? (
            <>
              <Pair t="09.08" v="中标通知" />
              <Pair t="11.11" v="正式签约" />
              <Pair t="12.18" v="设备交付，尚待验收" />
              <p className="note mt16">
                交付仍不能证明收入确认，下一步跟踪验收和财报披露。
              </p>
            </>
          ) : (
            <p>仅展示该公司已提供的事项阶段。</p>
          )}
        </>,
      );
    case "report":
      return modal(
        s.name + " · 模拟原文定位",
        <>
          <p>
            2026 年第三季度报告，10 月 28 日披露。虚构公司，仅演示如何定位原表。
          </p>
          <Pair t="第 8 页 · 应收账款" v="38.40 亿元" />
          <Pair t="第 8 页 · 存货" v="24.50 亿元" />
          <Pair t="第 10 页 · 归母净利润" v="18.60 亿元" />
          <Pair t="第 12 页 · 经营现金流" v="9.20 亿元" />
        </>,
      );
    case "stage":
      return modal(
        "走势阶段 · " + s.stage,
        <>
          <p>
            近 60
            个可比收盘，按结构破坏、反转候选、主升特征、上行回调、弱势反弹、修复观察、启动候选、弱势延续、震荡整理、方向未明依次判定。
          </p>
          {s.upDays != null && (
            <Pair
              t="前期 8 日 · 上行 / 偏弱"
              v={s.upDays + " 日 / " + s.downDays + " 日"}
            />
          )}
          <Pair t="收盘" v={fmt(s.close)} />
          <Pair t="MA5 / MA10" v={fmt(s.ma5) + " / " + fmt(s.ma10)} />
          <Pair
            t="MA20 · 五日前 → 今日"
            v={fmt(s.ma20past) + " → " + fmt(s.ma20)}
          />
          <Pair
            t="此前 20 日高低收盘"
            v={fmt(s.high20) + " / " + fmt(s.low20)}
          />
          <Pair t="5 日、20 日收益" v={signed(s.r5) + " / " + signed(s.r20)} />
          <p className="note mt20">
            前期背景取 T−10 到 T−3 共八日，至少五日同时站上上行 MA20
            才算上行背景。MA20 与五日前比较。
          </p>
        </>,
      );
  }
  return null;
}
function Dashboard({
  d,
  dates,
  onDate,
  refresh,
}: {
  d: Day;
  dates: Dates;
  refresh: (manual?: boolean) => void;
  onDate: (v: string) => void;
}) {
  const w = useWork(d, dates, onDate, refresh);
  const latest = dates.recent.at(-1);
  const panel = w.settings;
  const setting = (id: string) => w.open("setting", id);
  const Page =
    (
      {
        market: Market,
        sector: SectorPage,
        screen: Screen,
        stock: Stock,
        compare: Compare,
        lab: Lab,
        track: Tracking,
      } as Record<string, React.FC<Props>>
    )[w.page] || Market;
  return (
    <>
      <header
        id="header"
        onClickCapture={(e) => {
          const a = (e.target as Element).closest("a");
          if (panel && a) {
            e.preventDefault();
            w.open("leave-settings", a.hash.slice(1));
          }
        }}
      >
        <div className="content topbar">
          <a className="brand" href="#market">
            <img src="/pilot.svg" width={36} height={36} />
            QuantPilot
          </a>
          <nav className="nav">
            {nav.map(([route, title]) => (
              <a
                key={route}
                href={"#" + route}
                className={
                  !panel && (w.page === "sector" ? "market" : w.page) === route
                    ? "active"
                    : ""
                }
              >
                {title}
              </a>
            ))}
          </nav>
          <div className="row headtools">
            <button
              className="demo row gap6"
              onClick={() => (panel ? setting("feed") : w.open("sources"))}
            >
              <Database size={14} />
              {w.demo
                ? "示意数据"
                : w.source === "recent"
                  ? dates.update.running
                    ? "更新中"
                    : "盘后行情"
                  : "历史行情"}
            </button>
            <div className="row gap12">
              <button
                className="icoBtn"
                aria-label={panel ? "搜索设置" : "搜索公司"}
                title={panel ? "搜索设置" : "搜索公司 ⌘ K"}
                onClick={() => (panel ? setting("search") : w.open("search"))}
              >
                <Search size={19} />
              </button>
              <button
                aria-label="跟踪动态"
                onClick={() => (panel ? setting("alarms") : w.open("alerts"))}
                className={
                  "icoBtn " +
                  (w.personal.length && prefs.alarms.on ? "notif" : "")
                }
              >
                <Bell size={19} />
              </button>
              <button
                aria-label="系统设置"
                title="系统设置"
                className={"icoBtn " + (panel ? "gearOn" : "")}
                onClick={() => (panel ? setting("ai") : w.go("settings"))}
              >
                <Gear size={20} />
              </button>
            </div>
            <button
              className="avatar"
              onClick={() => (panel ? setting("backup") : w.open("sources"))}
            >
              研
            </button>
          </div>
        </div>
      </header>
      {panel && <Settings w={w} />}
      <div
        hidden={panel}
        className={
          "workRoot " +
          (prefs.display.color === "绿涨红跌" ? "reverse " : "") +
          (prefs.display.density === "紧凑" ? "dense" : "")
        }
      >
        {w.source === "recent" && latest && latest !== d.date && (
          <div className="content updateHint">
            <button onClick={() => w.onDate(latest)}>
              最新收盘 {latest}　·　切到最新 <ChevronRight size={13} />
            </button>
          </div>
        )}
        <Page w={w} />
        <footer className="foot content">
          <span>
            QuantPilot　·　
            {w.demo
              ? "虚构公司与模拟数据，仅供体验"
              : (w.source === "recent"
                  ? "BaoStock 盘后行情　 /　"
                  : "BaoStock 历史回放　 /　") +
                d.date +
                "　 /　沪深普通 A 股　 /　证监会行业分类"}{" "}
          </span>
          <Link gray onClick={() => w.open("sources")}>
            数据说明与切换
          </Link>
        </footer>
        {!panel && <Panels w={w} />}
      </div>
      {w.tip && (
        <div id="toast" className="show">
          {w.tip}
        </div>
      )}
    </>
  );
}
function App() {
  const [dates, setDates] = useState<Dates>();
  const [d, setDay] = useState<Day>(),
    [error, setError] = useState(false),
    [date, select] = useState("");
  async function calendar(manual = false) {
    const response = await fetch(manual ? "/api/update" : "/api/dates", {
      method: manual ? "POST" : "GET",
    });
    if (!response.ok) throw new Error("交易日历读取失败");
    const ds: Dates = await response.json();
    if (dates && ds.reportsVersion !== dates.reportsVersion) clearReportCache();
    setDates(ds);
    setError(false);
    setDateIfNeeded(ds);
  }
  function setDateIfNeeded(ds: Dates) {
    const p = new URLSearchParams(location.search).get("date");
    select(
      (day) =>
        day ||
        (p && [...ds.recent, ...ds.demo, ...ds.history].includes(p)
          ? p
          : ds[ds.config.feed.source].at(-1) ||
            ds.recent.at(-1) ||
            ds.history[1] ||
            ds.demo[1]),
    );
  }
  useEffect(() => {
    calendar().catch(() => setError(true));
  }, []);
  useEffect(() => {
    if (!dates) return;
    const poll = setInterval(
      () => calendar().catch(() => {}),
      dates.update.running ? 2000 : 60000,
    );
    return () => clearInterval(poll);
  }, [dates?.update.running, dates?.reportsVersion]);
  useEffect(() => {
    let live = true;
    if (date)
      getDay(date)
        .then((v) => {
          if (live) {
            setDay(v);
            const link = new URL(location.href);
            link.searchParams.set("date", date);
            history.replaceState(null, "", link);
          }
        })
        .catch(() => setError(true));
    return () => {
      live = false;
    };
  }, [date, dates?.reportsVersion]);
  if (error)
    return (
      <Empty>
        无法读取行情。请检查本地服务或
        <a href="/?date=2026-12-18">打开评审示例</a>。
      </Empty>
    );
  return d && dates ? (
    <>
      <Dashboard
        key={windowFor(d.date, dates)}
        d={d}
        dates={dates}
        onDate={select}
        refresh={(manual = true) =>
          calendar(manual).catch(() =>
            setDates({
              ...dates,
              update: { ...dates.update, message: "暂时无法连接本机更新服务" },
            }),
          )
        }
      />
      {date !== d.date && (
        <div id="toast" className="show">
          读取 {date} 行情…
        </div>
      )}
    </>
  ) : (
    <div className="loading">
      <img src="/pilot.svg" width={45} />
      <h2>QuantPilot</h2>
      <span className="muted">正在读取研究日行情…</span>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
