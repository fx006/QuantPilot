import { useState } from "react";
import {
  Bell,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  Layers,
} from "lucide-react";
import {
  Props,
  Link,
  Seg,
  Change,
  DateBtn,
  SmallName,
  Ask,
  Ai,
  Empty,
  Work,
} from "./common";
import {
  fmt,
  signed,
  tone,
  results,
  fresh,
  firstQ,
  realQ,
  difference,
} from "./research";
import { prefs, money } from "./preferences";
import { Spark, Heat, Chart } from "./Charts";

function startFrom(w: Work, id: string, trend = false) {
  const q = {
    ...fresh(w.demo),
    industry: id,
    local: prefs.rules.scope === "行业内重排",
  };
  if (trend) {
    q.rules = [];
    q.methods = ["trend"];
    q.text = "四因子趋势前" + prefs.rules.trend;
    q.local = true;
  }
  w.reset(q);
  w.setMode(trend ? 1 : 0);
  w.go("screen");
}
function lead(w: Work) {
  const strongest = w.d.sectors.find((s) => s.rank === 1) ?? w.d.sectors[0];
  const n = w.d.breadth.at(-1)!,
    p = w.d.breadth.at(-2)!;
  const delta = 100 * (n.up / n.count - p.up / p.count);
  const direction =
    strongest.up < strongest.prevUp
      ? "，但上涨公司减少"
      : strongest.up > strongest.prevUp
        ? "，更多成员参与上涨"
        : "";
  return { s: strongest, n, p, delta, direction };
}
function savedHint(w: Work) {
  const item = w.personal.find((t) => t.query);
  if (!item?.query || !w.previous) return "";
  const diff = difference(
    results(w.previous, item.query).rows,
    results(w.d, item.query).rows,
  );
  return (
    "较前一日 · " +
    item.name +
    " 新进 " +
    diff.added.length +
    " 只，移出 " +
    diff.removed.length +
    " 只"
  );
}
export function Market({ w }: Props) {
  const [expanded, setExpanded] = useState(false),
    [rel, setRel] = useState(0),
    [tab, setTab] = useState(0);
  const { d, go } = w,
    { s, n, p, delta, direction } = lead(w);
  const weak = d.sectors
    .filter(
      (t) =>
        t.prevRank &&
        t.prevRank <= 12 &&
        t.spread < 0 &&
        t.prevUp > t.up &&
        t.rank != null,
    )
    .sort((a, b) => b.rank! - a.rank!)[0];
  const alternative =
    d.sectors.find((t) => t.id !== s.id && t.wins === 5) ?? d.sectors[1];
  const hint = savedHint(w);
  const pullbacks = results(d, fresh(w.demo)).rows;
  const example =
    d.sectors.find((a) => a.rank && pullbacks.some((x) => x.sector === a.id)) ??
    s;
  const matches = pullbacks.filter((a) => a.sector === example.id).length;
  const plus = d.indices.filter((t) => t.change > 0).length;
  const breadthText = delta > 0 ? "上涨面扩大" : "上涨面收窄";
  const headline =
    plus === d.indices.length && n.up * 2 < n.count
      ? "指数齐涨，个股上涨不足半数"
      : plus === 0 && n.up * 2 > n.count
        ? "指数回落，多数个股逆势上涨"
        : breadthText;
  const trending = d.stocks
    .filter((a) => a.trend)
    .sort((a, b) => a.trend! - b.trend!);
  const moves =
    tab === 0
      ? trending.filter((a) => a.r1! > 0 && a.close > a.high20!).slice(0, 5)
      : trending.filter((a) => a.stage === "上行回调").slice(0, 5);
  const events = w.demo
    ? d.stocks
        .filter((a) => a.event)
        .filter((a) => !tab || a.event === "签约" || a.event === "交付")
    : moves;
  return (
    <>
      <section className="hero">
        <img className="heroart" alt="" src="/ridge.svg" />
        <div className="content heroInside">
          <div className="heroTitle">
            <h1>市场总览</h1>
            <i className="divider" />
            <DateBtn w={w} />
            <span className="row f13 muted">
              <i className="dot" />
              {w.demo
                ? "示意数据"
                : w.source === "recent"
                  ? "盘后行情"
                  : "历史回放"}
              　收盘 15:00
            </span>
          </div>
          <Ask w={w} text={w.demo ? firstQ : realQ} />
          <div className="ideas">
            <span>试试问</span>
            <button onClick={() => w.industryPage(s.id)}>
              近 5 日谁在跑赢市场？
            </button>
            <i className="divider" />
            <button onClick={() => w.ask("四因子趋势榜和纯动量榜的并集")}>
              趋势与动量榜有何不同？
            </button>
            <i className="divider" />
            <button onClick={() => w.open("search")}>直接研究一家公司</button>
          </div>
        </div>
      </section>
      <div className="content stack overview">
        <section className="card verdict">
          <div className="split wrap">
            <div className="row gap10">
              <Ai />
              <h2>今日市场研判</h2>
              <span className="divider" />
              <b className="f16">
                {headline} · {s.name}
                {s.spread > 0 ? "相对领先" : "相对抗跌"}
                {direction}
              </b>
            </div>
            <button
              className="link gray"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "收起" : "展开研判"}
              {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
          <p className="decision">
            {plus} 个指数上涨，沪深上涨占比{" "}
            <button onClick={() => w.open("breadth")}>
              {fmt((n.up / n.count) * 100, 1)}%
            </button>
            ，较前一日{delta >= 0 ? "增加" : "下降"} {fmt(Math.abs(delta), 1)}{" "}
            个百分点。
            <button onClick={() => w.industryPage(s.id)}>{s.name}</button>近 5
            日有 {s.wins} 日跑赢市场，今日相对市场{" "}
            <b className={tone(s.spread)}>{signed(s.spread, 2, " 个百分点")}</b>
            ，上涨家数由 {s.prevUp} 家变为 {s.up} 家。
          </p>
          {expanded && (
            <p className="decision">
              前一日 {p.up} 家上涨。{s.name}今日涨跌中位数 {signed(s.median)}
              ，剔除成交额前三后仍为 {signed(s.without)}。
              {weak ? (
                <>
                  <button onClick={() => w.industryPage(weak.id)}>
                    {weak.name}
                  </button>
                  从第 {weak.prevRank} 降至第 {weak.rank}，上涨公司减少{" "}
                  {weak.prevUp - weak.up} 家。
                </>
              ) : null}
              单日收窄仍需结合后续广度与相对强度确认。
            </p>
          )}
          <div className="row gap16 wrap thesisLinks">
            <button onClick={() => startFrom(w, example.id)}>
              {example.name} · {matches} 只缩量回踩 <ChevronRight size={14} />
            </button>
            <button onClick={() => w.industryPage(alternative.id)}>
              对照{alternative.name} · {alternative.wins}/5 日跑赢{" "}
              <ChevronRight size={14} />
            </button>
            {hint ? (
              <button className="push" onClick={() => go("track")}>
                <Bell size={14} />
                {hint}
              </button>
            ) : (
              <button
                className="push"
                onClick={() => w.inspect(trending[0].code)}
              >
                趋势榜首 · {trending[0]?.name}
                <ChevronRight size={14} />
              </button>
            )}
          </div>
        </section>
        <section className="card indexes">
          {d.indices.map((ix) => (
            <button
              key={ix.code}
              className="index"
              onClick={() => w.open("index", ix.code)}
            >
              <span className="row gap4 medium">
                {ix.name}
                <ChevronRight size={14} />
              </span>
              <div className="split">
                <div className="col gap4">
                  <b className={"idxVal num " + tone(ix.change)}>
                    {ix.value.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </b>
                  <Change x={ix.change} />
                </div>
                <Spark values={ix.path} v={ix.change} />
              </div>
            </button>
          ))}
          <button className="index" onClick={() => w.open("breadth")}>
            <div className="split">
              <b>市场广度</b>
              <span className="muted f12">
                上涨占比{" "}
                <b className="ink f14">{fmt((n.up / n.count) * 100, 1)}%</b>
              </span>
            </div>
            <div className="breadth">
              <i style={{ flex: n.up, background: "#f26162" }} />
              <i
                style={{ flex: n.count - n.up - n.down, background: "#c8cfdd" }}
              />
              <i style={{ flex: n.down, background: "#14b38d" }} />
            </div>
            <div className="split f13 medium mt4">
              <span className="up">涨 {n.up}</span>
              <span className="muted">平 {n.count - n.up - n.down}</span>
              <span className="down">跌 {n.down}</span>
            </div>
          </button>
        </section>
        <section className="grid sides">
          <div className="card pad col">
            <div className="cardhead">
              <div className="row gap10">
                <h2>行业热力图</h2>
                <button className="link gray" onClick={() => w.open("sources")}>
                  {w.demo ? "申万一级示意" : "证监会行业"}
                  <ChevronDown size={14} />
                </button>
              </div>
              <Seg labels={["当日涨跌", "相对强度"]} idx={rel} set={setRel} />
            </div>
            <Heat w={w} relative={!!rel} />
            <div className="split heatcaption f12 muted">
              <span>
                成交额前 16 行业 · 面积表示成交额 · 颜色表示
                {rel ? "相对强度" : "涨跌中位数"}
              </span>
              <div className="row gap6">
                跌<span className="gradient" />涨
              </div>
            </div>
          </div>
          <div className="card pad">
            <div className="cardhead">
              <h2 className="row">
                行业强度榜{" "}
                <button
                  aria-label="行业强度说明"
                  className="hint"
                  onClick={() => w.open("sources")}
                >
                  <CircleHelp size={15} />
                </button>
              </h2>
              <Link gray onClick={() => w.open("industryList")}>
                更多行业
              </Link>
            </div>
            <Strength w={w} />
          </div>
        </section>
        <section className="grid sides">
          <div className="card pad">
            <div className="cardhead">
              <h2>市场事件</h2>
              <Seg
                labels={
                  w.demo ? ["全部", "合同进展"] : ["突破前高", "上行回调"]
                }
                idx={tab}
                set={setTab}
              />
            </div>
            {events.map((t) => (
              <button
                key={t.code}
                className="eventrow"
                onClick={() => w.inspect(t.code, 2)}
              >
                <small className="muted">
                  {w.demo ? "公告示例" : "收盘确认"}
                </small>
                <span className="tag blue">{t.event || t.stage}</span>
                <span className="grow">
                  {t.name}　
                  {w.demo
                    ? "查看事项进展"
                    : (tab ? "仍在 MA20 上方" : "收盘突破此前 20 日最高收盘") +
                      " · 成交量为前五日中位数的 " +
                      fmt(t.volRatio, 0) +
                      "%"}
                </span>
                <Change x={t.r1} />
              </button>
            ))}
            {events.length === 0 && <Empty>当日没有匹配事件</Empty>}
          </div>
          <div className="card pad">
            <div className="cardhead">
              <h2>{w.personal.length ? "跟踪动态" : "研究线索"}</h2>
              <Link gray onClick={() => go("track")}>
                我的跟踪
              </Link>
            </div>
            {w.personal.slice(0, 3).map((t) => (
              <button
                className="watchrow"
                key={t.id}
                onClick={() => {
                  w.setSavedId(t.id);
                  go("track");
                }}
              >
                <span className="miniIcon">
                  <Bell size={18} />
                </span>
                <b>{t.name}</b>
                <span className="push muted f12">
                  {t.query ? "条件" : t.watch ? "情景" : "名单"}
                </span>
              </button>
            ))}
            {!w.personal.length &&
              [s, alternative, weak].filter(Boolean).map((t, i) => (
                <button
                  key={i}
                  className="watchrow"
                  onClick={() => w.industryPage(t!.id)}
                >
                  <span className="miniIcon">
                    <Layers size={18} />
                  </span>
                  <div>
                    <b>
                      {t!.name} ·{" "}
                      {["相对强度领先", "持续性对照", "参与度下降"][i]}
                    </b>
                    <div className="note">
                      近五日跑赢 {t!.wins} 天　今日行业强度第 {t!.rank} 名
                    </div>
                  </div>
                </button>
              ))}
          </div>
        </section>
      </div>
    </>
  );
}
export function Strength({ w, all = false }: Props & { all?: boolean }) {
  return (
    <>
      <div className="strength labels">
        <span>行业</span>
        <span>强度分位</span>
        <span className="center">近 5 日表现</span>
        <span className="end">跑赢</span>
      </div>
      {w.d.sectors
        .filter((s) => s.rank)
        .slice(0, all ? undefined : 7)
        .map((s, k) => (
          <button
            key={s.id}
            title={s.full}
            className="strength"
            onClick={() => w.industryPage(s.id)}
          >
            <span className="row nowrap">
              <b className={"rank num " + (k < 3 ? "blue" : "")}>{s.rank}</b>
              {s.name}
            </span>
            <span className="row">
              <span className="scoreline">
                <i
                  style={{
                    width: s.score + "%",
                    background: k < 3 ? "#4376fb" : "#90afff",
                  }}
                />
              </span>
              <b className="f13 num end" style={{ width: 36 }}>
                {fmt(s.score, 1)}
              </b>
            </span>
            <span className="daycells">
              {s.gaps.map((v, j) => (
                <i
                  title={signed(v, 2, " pp")}
                  style={{
                    background:
                      v == null || v === 0
                        ? "#eee"
                        : v > 0
                          ? "#ff8b85"
                          : "#75cdb5",
                  }}
                  key={j}
                />
              ))}
            </span>
            <span className="end num">
              {s.wins} <span className="hint">/ 5</span>
            </span>
          </button>
        ))}
    </>
  );
}
export function SectorPage({ w }: Props) {
  const s = w.sector;
  const [ex, setEx] = useState(false);
  const [sort, setSort] = useState(0);
  const members = w.d.stocks
    .filter((x) => x.sector === s.id && x.r1 != null)
    .sort((a, b) => b.amount - a.amount);
  const list = ex ? members.slice(3) : members;
  const lead = [...list].sort((a, b) =>
    sort === 0
      ? b.r1! - a.r1!
      : sort === 1
        ? b.amount - a.amount
        : (a.localTrend ?? 1e5) - (b.localTrend ?? 1e5),
  );
  const median = ex ? s.without : s.median;
  const up = ex
      ? s.up - members.slice(0, 3).filter((x) => x.r1! > 0).length
      : s.up,
    count = ex ? s.count - 3 : s.count;
  return (
    <main className="content stack">
      <div>
        <div className="crumb">
          <button onClick={() => w.go("market")}>市场总览</button> / 行业透视
        </div>
        <div className="pagehead">
          <div className="row gap12">
            <h1>{s.name}</h1>
            <span className="tag blue">{s.full}</span>
            <DateBtn w={w} />
          </div>
          <div className="row">
            {ex && (
              <button className="btn" onClick={() => setEx(false)}>
                恢复全部成员
              </button>
            )}
            <button className="btn" onClick={() => startFrom(w, s.id, true)}>
              行业内趋势榜
            </button>
            <button className="btn primary" onClick={() => startFrom(w, s.id)}>
              在行业中选股
            </button>
          </div>
        </div>
        <div className="card pad">
          <div className="kpis">
            {[
              ["涨跌中位数", signed(median)],
              [
                "相对市场",
                signed(
                  median == null ? null : median - w.d.breadth.at(-1)!.median,
                  2,
                  " pp",
                ),
              ],
              ["原行业强度", s.rank ? "第 " + s.rank + " 名" : "未排名"],
              ["近 5 日跑赢", (s.wins ?? "—") + " / 5 天"],
              ["上涨家数", up + " / " + Math.max(count, 0)],
            ].map(([t, v]) => (
              <div className="kpi" key={t}>
                <span>{t}</span>
                <b>{v}</b>
              </div>
            ))}
          </div>
          <div className="insight mt20">
            <Ai />
            <div className="grow">
              成交额前三为{" "}
              {members
                .slice(0, 3)
                .map((t) => t.name)
                .join("、")}
              。剔除后中位涨跌从 {signed(s.median)} 变为 {signed(s.without)}
              。只调整今日对照，行业榜仍按原成员计算。
            </div>
            {s.count > 3 && (
              <button className="link" onClick={() => setEx(!ex)}>
                {ex ? "恢复全部成员" : "剔除成交额前三家"}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="card pad">
        <div className="cardhead">
          <h2>近五日相对市场强度</h2>
          <span className="muted f13">行业中位数 − 市场中位数 · 百分点</span>
        </div>
        <Chart
          height={175}
          option={{
            grid: { top: 24, bottom: 25, left: 45, right: 30 },
            xAxis: {
              type: "category",
              data: w.d.breadth.map((b) => b.date.slice(5)),
            },
            yAxis: {
              type: "value",
              splitLine: { lineStyle: { color: "#eef1f7" } },
            },
            series: [
              {
                type: "bar",
                barWidth: 42,
                label: { show: true, position: "top" },
                data: s.gaps.map((n) => ({
                  value: n == null ? null : +fmt(n),
                  itemStyle: { color: n! > 0 ? "#ff7976" : "#5cc4a8" },
                })),
              },
            ],
          }}
        />
      </div>
      <div className="card">
        <div className="toolbar">
          <h2>成员对照{w.demo ? " · 资料节选" : ""}</h2>
          <Seg
            labels={["当日领涨", "成交额", "行业趋势"]}
            idx={sort}
            set={setSort}
          />
          <Link onClick={() => w.compare(lead.slice(0, 3))}>对比前三家</Link>
        </div>
        <div className="tablebox">
          <table>
            <thead>
              <tr>
                <th className="left">股票</th>
                <th>收盘</th>
                <th>今日涨跌</th>
                <th>成交额</th>
                <th>20 日收益</th>
                <th>趋势全池</th>
                <th>行业重排</th>
                <th>走势阶段</th>
              </tr>
            </thead>
            <tbody>
              {lead.map((t) => (
                <tr key={t.code}>
                  <td className="left">
                    <SmallName w={w} s={t} />
                  </td>
                  <td>{fmt(t.close)}</td>
                  <td>
                    <Change x={t.r1} />
                  </td>
                  <td>{money(t.amount)}</td>
                  <td>
                    <Change x={t.r20} />
                  </td>
                  <td>{t.trend ?? "—"}</td>
                  <td>{t.localTrend ?? "—"}</td>
                  <td>{t.stage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
