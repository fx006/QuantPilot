import { useEffect, useState } from "react";
import {
  Bookmark,
  Bell,
  Layers,
  ChevronRight,
  SlidersHorizontal,
} from "lucide-react";
import {
  Props,
  Link,
  Seg,
  DateBtn,
  Change,
  Empty,
  SmallName,
  getDay,
  Save as Saved,
  Ai,
} from "./common";
import {
  Security,
  Day,
  fmt,
  codeText,
  signed,
  methods,
  Method,
  results,
  summary,
  studyStocks,
  changeReason,
  transfers,
  retainedReason,
  periodShift,
  rank,
  difference,
  observeLine,
  sinceResearch,
  comparePeriod,
} from "./research";
import { Backtest } from "./Performance";
import { Alerts } from "./Alerts";
import { prefs } from "./preferences";
import { Paths, colors } from "./Charts";
import { financeDemo } from "./Stock";
import { useMethod } from "./Screen";

export function Compare({ w }: Props) {
  const [idx, set] = useState(0);
  const [n, setN] = useState(prefs.research.period === 20 ? 1 : 0);
  const rows = (
    w.basket.length
      ? w.basket
      : w.picked.length >= 2
        ? w.picked.map((s) => s.code)
        : w.ordered.slice(0, 3).map((s) => s.code)
  )
    .map((id) => w.map.get(id))
    .filter(Boolean) as Security[];
  const days = n ? 20 : 5;
  const { best, value, excess } = comparePeriod(rows, days);
  return (
    <main className="content stack">
      <div>
        <div className="pagehead">
          <div className="row gap12">
            <h1>多股对比</h1>
            <DateBtn w={w} />
          </div>
          <div className="row">
            <button className="btn" onClick={() => w.go("screen")}>
              返回选股
            </button>
            <button
              className="btn primary"
              disabled={!rows.length}
              onClick={() => {
                w.setBasket(rows.map((s) => s.code));
                w.open("fixed");
              }}
            >
              <Bookmark size={16} />
              保存名单
            </button>
          </div>
        </div>
        <div className="grid stockList">
          {rows.map((s, i) => (
            <button
              key={s.code}
              className="card pad"
              onClick={() => w.inspect(s.code)}
            >
              <div className="split">
                <h2 className="row">
                  <i className="dot" style={{ color: colors[i] }} />
                  {s.name}
                </h2>
                {prefs.display.code && (
                  <small className="hint">{codeText(s.code)}</small>
                )}
              </div>
              <div className="split mt12">
                <b className="f20 num">{fmt(s.close)}</b>
                <Change x={s.r1} />
              </div>
            </button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <>
          <section className="card pad">
            <div className="cardhead">
              <h2>同期累计涨跌</h2>
              <Seg idx={n} set={setN} labels={["近 5 日", "近 20 日"]} />
            </div>
            <Paths w={w} rows={rows} n={days} />
            {best && (
              <div className="insight mt16">
                <Ai />
                {best.name} 在这组公司中近 {days} 日收益最高，为{" "}
                {signed(value(best))}
                。同期相对本行业中位数 {signed(excess, 2, " 个百分点")}。
              </div>
            )}
          </section>
          <div className="card">
            <div className="toolbar">
              <h2>同口径差异</h2>
              <Seg idx={idx} set={set} labels={["趋势与量价", "经营与估值"]} />
            </div>
            <div className="tablebox">
              <table>
                <thead>
                  <tr>
                    <th className="left">公司</th>
                    {(idx
                      ? [
                          "市盈率 TTM",
                          "市净率",
                          (w.demo
                            ? "前三季度"
                            : (w.d.finance?.period ?? "本期")) +
                            " 归母净利润同比",
                          "经营现金流 / 归母净利",
                          (w.d.finance?.years.at(-1) || "2025") +
                            " 年经营现金流",
                        ]
                      : [
                          "今日涨跌",
                          days + " 日收益",
                          "成交量比",
                          "趋势名次",
                          "动量名次",
                          "走势阶段",
                        ]
                    ).map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => {
                    const f = financeDemo[s.code];
                    return (
                      <tr key={s.code}>
                        <td className="left">
                          <SmallName w={w} s={s} />
                        </td>
                        {idx ? (
                          <>
                            <td>
                              {s.pe != null && s.pe < 0 ? "亏损" : fmt(s.pe)}
                            </td>
                            <td>{fmt(s.pb)}</td>
                            <td>{signed(f?.[3] ?? s.profitGrowth)}</td>
                            <td>{fmt(f?.[4] ?? s.cashRatio)}</td>
                            <td>
                              {f
                                ? f[2] + " 亿"
                                : s.annualCash == null
                                  ? "—"
                                  : fmt(s.annualCash) + " 亿"}
                            </td>
                          </>
                        ) : (
                          <>
                            <td>
                              <Change x={s.r1} />
                            </td>
                            <td>
                              <Change x={value(s)} />
                            </td>
                            <td>{fmt(s.volRatio, 1)}%</td>
                            <td>{s.trend ?? "—"}</td>
                            <td>{s.momentum ?? "—"}</td>
                            <td>{s.stage}</td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="pad note">
              同一研究日 · 趋势与动量使用原榜单，动量按 20
              日收益排名。未覆盖的财务字段以横线标出。
            </div>
          </div>
        </>
      ) : (
        <Empty>请先到智能选股勾选 2 至 6 家公司。</Empty>
      )}
    </main>
  );
}
function Follow({ w, item }: Props & { item: Saved }) {
  const [start, setStart] = useState<Day>();
  const [steps, setSteps] = useState<
    (Pick<Security, "close" | "r1" | "stage" | "factor"> & { date: string })[]
  >([]);
  const [failedLoad, setFailedLoad] = useState(false);
  const [view, setView] = useState(0);
  const [limit, show] = useState(100);
  const dates = w.options
    .filter((d) => d > item.date && d <= w.d.date)
    .slice(0, 5);
  useEffect(() => {
    let alive = true;
    setSteps([]);
    setView(0);
    show(100);
    getDay(item.date).then((d) => alive && setStart(d));
    setFailedLoad(false);
    if (item.watch && dates.length)
      fetch(
        "/api/review/" +
          item.date +
          "/" +
          item.ids![0] +
          "?through=" +
          w.d.date,
      )
        .then((r) => {
          if (!r.ok) throw new Error();
          return r.json();
        })
        .then((ds) => alive && setSteps(ds))
        .catch(() => alive && setFailedLoad(true));
    return () => {
      alive = false;
    };
  }, [item, w.d.date]);
  if (!start) return <Empty>读取原研究…</Empty>;
  if (w.d.date < item.date)
    return (
      <Empty>
        当前早于保存日期 {item.date}。
        <button className="link" onClick={() => w.onDate(item.date)}>
          回到保存日
        </button>
      </Empty>
    );
  if (item.query) {
    const q = item.query;
    const prior = results(start, q).rows,
      next = results(w.d, q).rows;
    const diff = difference(prior, next);
    const names = new Map(studyStocks(start, q).map((s) => [s.code, s]));
    const now = new Map(studyStocks(w.d, q).map((s) => [s.code, s]));
    const changes = [diff.added, diff.removed, diff.kept];
    const changed = transfers(names, diff.kept, q);
    const current = w.d.date === item.date;
    const list = view
      ? view === 4
        ? changed
        : changes[view - 1]
      : [...diff.added, ...diff.removed, ...diff.kept];
    return (
      <>
        <div className="card pad">
          <div className="split">
            <h2>{item.name}</h2>
            <Link
              onClick={() => {
                w.reset(q);
                w.go("screen");
              }}
            >
              按当前日打开条件
            </Link>
          </div>
          <p className="note mt12">
            {summary(q)} ·{" "}
            {w.d.sectors.find((s) => s.id === q.industry)?.name || "沪深 A 股"}
          </p>
          <div className="insight mt16">
            <Ai />
            {current
              ? "保存日共 " +
                prior.length +
                " 只，选择之后的交易日可查看名单变化。"
              : item.date +
                " 的 " +
                prior.length +
                " 只 → " +
                w.d.date +
                " 的 " +
                next.length +
                " 只。相同条件下仅改变研究日。"}
          </div>
          {!current && (
            <div className="note mt12">{periodShift(start, w.d, q)}</div>
          )}
          {!current && (
            <div className="three grid mt16">
              {changes.map((items, i) => (
                <button
                  key={i}
                  className={"paper count " + ["up", "down", "blue"][i]}
                  onClick={() => setView(i + 1)}
                >
                  {["新进", "移出", "留存"][i]}　
                  <b className="numbers">{items.length}</b>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="card">
          <div className="toolbar">
            <h2>{current ? "保存时名单" : "逐股变化"}</h2>
            {!current && (
              <Seg
                idx={view}
                set={setView}
                labels={[
                  "全部",
                  "新进",
                  "移出",
                  "留存",
                  ...(changed.length ? ["入选理由变化 " + changed.length] : []),
                ]}
              />
            )}
          </div>
          <div className="tablebox">
            <table>
              <thead>
                <tr>
                  <th className="left">股票</th>
                  <th>状态</th>
                  <th>原趋势</th>
                  <th>现趋势</th>
                  <th>主要依据</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, limit).map((s) => {
                  const x = names.get(s.code),
                    y = now.get(s.code),
                    added = diff.added.includes(s),
                    removed = diff.removed.includes(s);
                  const reason =
                    added || removed
                      ? changeReason(x, y, q, w.demo)
                      : current
                        ? "保存日入选"
                        : retainedReason(x!, y!, q);
                  return (
                    <tr key={s.code}>
                      <td className="left">
                        <SmallName w={w} s={s} />
                      </td>
                      <td>
                        {current
                          ? "基线"
                          : added
                            ? "新进"
                            : removed
                              ? "移出"
                              : "留存"}
                      </td>
                      <td>{x ? (rank(x, q, "trend") ?? "—") : "—"}</td>
                      <td>{y ? (rank(y, q, "trend") ?? "—") : "—"}</td>
                      <td
                        style={{
                          whiteSpace: "normal",
                          lineHeight: 1.7,
                          maxWidth: 390,
                        }}
                      >
                        {reason}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {list.length > limit && (
            <button className="link pad" onClick={() => show(limit + 100)}>
              查看更多公司（还有 {list.length - limit} 只）
            </button>
          )}
        </div>
      </>
    );
  }
  const baseline = new Map(start.stocks.map((s) => [s.code, s]));
  const stocks = item
    .ids!.map((id) => w.map.get(id) ?? baseline.get(id)!)
    .filter(Boolean);
  if (item.watch) {
    const watch = item.watch;
    const code = item.ids![0];
    const base = baseline.get(code)!;
    let failed = false,
      wasBelow = false;
    return (
      <div className="card pad">
        <div className="split">
          <h2>{item.name}</h2>
          <Link onClick={() => w.inspect(code, watch.event ? 2 : 0)}>
            {watch.event ? "查看后续公告" : "查看公司"}
          </Link>
        </div>
        {watch.event && (
          <p className="mt12">
            {watch.published}　
            <a
              className="blue"
              target="_blank"
              rel="noreferrer"
              href={watch.url}
            >
              {watch.event} · 公告原文 ↗
            </a>
          </p>
        )}
        <div className="insight mt16">
          以 {item.date} 收盘 {fmt(base.close)} 元为基准，观察区间{" "}
          {fmt(watch.low)} 至 {fmt(watch.high)}{" "}
          元。后五个交易日按研究日可比价格判读，保留原始收盘。
        </div>
        {failedLoad ? (
          <p className="note">暂未取得复核行情，请稍后重试。</p>
        ) : (
          steps.length < dates.length && (
            <p className="mt16 muted">正在读取后续收盘…</p>
          )
        )}
        {steps.map((step) => {
          const s = step;
          const result = observeLine(base, s, watch);
          if (!result)
            return (
              <div key={step.date} className="watchrow">
                {step.date}　缺少可比收盘
              </div>
            );
          const { broken, above, label, change, close, distance } = result;
          const history = broken
            ? failed
              ? wasBelow
                ? "仍在下沿或以下"
                : "再次失守"
              : base.close <= watch.low
                ? "尚未收回下沿"
                : "首次失守"
            : wasBelow
              ? "已收回观察线"
              : failed
                ? "此前曾失守"
                : "未失守";
          failed ||= broken;
          wasBelow = broken;
          return (
            <div key={step.date} className="watchday">
              <div className="row gap12 wrap">
                <b>{step.date}</b>
                <span
                  className={
                    "tag " +
                    (broken ? "down" : above && change > 0 ? "up" : "blue")
                  }
                >
                  {label}
                </span>
                <span>
                  较研究日 <Change x={change} />，{distance}
                </span>
                <span className="push muted f13">当日阶段 · {s.stage}</span>
              </div>
              <div className="note mt8">
                可比收盘 {fmt(close)} 元　·　原始收盘 {fmt(s.close)} 元　·　
                {history}
              </div>
            </div>
          );
        })}
        <div className="note mt16">
          已复核 {steps.length}/5 日。
          {steps.length < 5
            ? "只展示当前研究日已知的收盘。"
            : "观察窗口已结束。"}
        </div>
      </div>
    );
  }
  return (
    <div className="card pad">
      <div className="split">
        <h2>{item.name}</h2>
        <Link onClick={() => w.compare(stocks)}>对比这批公司</Link>
      </div>
      <div className="insight mt16">
        以 {item.date} 固定成员。区间收益按可比收盘计算。
      </div>
      <div className="tablebox mt16">
        <table>
          <thead>
            <tr>
              <th className="left">成员</th>
              <th>基准收盘</th>
              <th>本期收盘</th>
              <th>区间涨跌</th>
              <th>今日阶段</th>
            </tr>
          </thead>
          <tbody>
            {stocks.map((s) => (
              <tr key={s.code}>
                <td className="left">
                  <SmallName w={w} s={s} />
                </td>
                <td>{fmt(item.prices[s.code])}</td>
                <td>{fmt(w.map.get(s.code)?.close)}</td>
                <td>
                  <Change
                    x={
                      w.map.has(s.code)
                        ? (sinceResearch(baseline.get(s.code)!, s)?.change ??
                          null)
                        : null
                    }
                  />
                </td>
                <td>{w.map.get(s.code)?.stage ?? "当日无资料"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
export function Tracking({ w }: Props) {
  const item = w.personal.find((t) => t.id === w.savedId) || w.personal[0];
  const next = w.options[w.options.indexOf(w.d.date) + 1];
  return (
    <main className="content">
      <div className="pagehead">
        <div className="row gap16">
          <h1>我的跟踪</h1>
          <DateBtn w={w} />
        </div>
        <div className="row">
          {next && (
            <button className="btn" onClick={() => w.onDate(next)}>
              下一交易日 <ChevronRight size={16} />
            </button>
          )}
          <button className="btn primary" onClick={() => w.go("screen")}>
            继续选股
          </button>
        </div>
      </div>
      <div className="grid tracking" style={{ alignItems: "start" }}>
        <aside className="card pad">
          <h2 className="mb16">保存的研究</h2>
          {w.personal.map((t) => (
            <button
              className={"saved " + (t === item ? "active" : "")}
              key={t.id}
              onClick={() => w.setSavedId(t.id)}
            >
              <span className="miniIcon">
                {t.query ? (
                  <SlidersHorizontal size={17} />
                ) : t.watch ? (
                  <Bell size={17} />
                ) : (
                  <Bookmark size={17} />
                )}
              </span>
              <div className="grow">
                <b>{t.name}</b>
                <div className="muted f12 mt8">
                  {t.query
                    ? "保存条件"
                    : t.watch?.event
                      ? "公告跟踪"
                      : t.watch
                        ? "情景跟踪"
                        : "固定名单"}{" "}
                  · {t.date}
                </div>
              </div>
            </button>
          ))}
          <div className="note mt16">
            保存在当前浏览器。示意研究与历史行情独立显示。
          </div>
        </aside>
        <div className="stack">
          {prefs.alarms.on && item && (
            <div className="card pad">
              <h3 className="mb16">跟踪提醒</h3>
              <Alerts w={w} />
            </div>
          )}
          {item ? (
            <Follow key={item.id} w={w} item={item} />
          ) : (
            <div className="card pad">
              <h2>从这次研究开始跟踪</h2>
              <p className="mt16 muted">
                保存条件后可跨日筛选，固定名单后即可继续观察当时的公司。
              </p>
              <button
                className="btn primary mt20"
                onClick={() => w.go("screen")}
              >
                去智能选股
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
export function Lab({ w }: Props) {
  const compare = w.d.stocks
    .filter((s) => s.trend && s.trend <= 10)
    .sort((a, b) => a.trend! - b.trend!);
  return (
    <main className="content stack">
      <div className="pagehead">
        <div className="row gap16">
          <h1>策略研究</h1>
          <DateBtn w={w} />
        </div>
        <button
          className="btn primary"
          onClick={() => {
            w.setMode(1);
            w.go("screen");
          }}
        >
          组合条件
        </button>
      </div>
      <Backtest w={w} />
      <div className="grid three catalog">
        {(Object.keys(methods) as Method[]).map((m, k) => (
          <section key={m} className="card pad">
            <h2 className="row gap12">
              <span className="miniIcon">
                <Layers size={18} />
              </span>
              {methods[m]}
            </h2>
            <p className="muted mt16">
              {
                [
                  "四因子分位加权，保留全池名次。",
                  "同趋势池按 20 日收益排序。",
                  "量能与均线、回调幅度联合筛选。",
                  "短期大幅回落后低点回升。",
                  "按项目阶段查看直接公告，示例可用。",
                  "最近三个完整年报的经营现金流为正。",
                  "市盈率 TTM 不超过 30 倍。",
                ][k]
              }
            </p>
            <div className="split mt20">
              <button className="link" onClick={() => useMethod(w, m, false)}>
                应用到当前结果
              </button>
              <button
                className="btn tinted small"
                onClick={() => useMethod(w, m, true)}
              >
                查看当日名单
              </button>
            </div>
          </section>
        ))}
      </div>
      <section className="card pad">
        <div className="cardhead">
          <h2>同池对照 · 趋势前十</h2>
          <span className="muted f13">当日横截面 · 原版四因子基准</span>
        </div>
        <div className="tablebox">
          <table>
            <thead>
              <tr>
                <th className="left">公司</th>
                <th>趋势排名</th>
                <th>趋势分</th>
                <th>动量排名</th>
                <th>20 日涨幅</th>
              </tr>
            </thead>
            <tbody>
              {compare.map((s) => (
                <tr key={s.code}>
                  <td className="left">
                    <SmallName w={w} s={s} />
                  </td>
                  <td>{s.trend}</td>
                  <td>{fmt(s.score)}</td>
                  <td>{s.momentum}</td>
                  <td>
                    <Change x={s.r20} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
