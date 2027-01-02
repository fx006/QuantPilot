import { useState, useEffect } from "react";
import { ArrowUpRight, FileText } from "lucide-react";
import { Num, fmt, signed, tone, sec, clause, fresh, lines } from "./research";
import { Ai, Empty, Link, Props } from "./common";
import { Chart } from "./Charts";

import type { Forward } from "./Performance";
type Filing = {
  time: string;
  dateOnly?: boolean;
  title: string;
  url: string;
  base?: string;
  after?: Forward;
};
type Statement = {
  profit: Num;
  revenue: Num;
  cash: Num;
  receivables: Num;
  inventory: Num;
  published: Record<string, string>;
};
export type Report = {
  period: string;
  previous: string;
  current: Statement;
  prior: Statement;
  annual: Num[];
  annualPublished: (string | null)[];
  years: number[];
};
type Evidence = { report: Report | null; notices: Filing[] | null };
const facts = [
  ["revenue", "营业总收入", "INCOME"],
  ["profit", "归母净利润", "INCOME"],
  ["cash", "经营现金流净额", "CASHFLOW"],
  ["receivables", "应收账款 · 期末", "BALANCE"],
  ["inventory", "存货 · 期末", "BALANCE"],
] as const;
const yoy = (v: Num, old: Num) =>
  v != null && old != null && old > 0 ? 100 * (v / old - 1) : null;
function change(v: Num, old: Num) {
  if (v == null || old == null) return "—";
  if (old <= 0)
    return v > 0 ? "转正" : v === old ? "持平" : v > old ? "改善" : "减少";
  return signed(yoy(v, old), 1);
}

export function Reports({ w, events = false }: Props & { events?: boolean }) {
  const s = w.stock;
  const levels = lines(s);
  const url = "/api/company/" + w.d.date + "/" + s.code;
  const [data, set] = useState<Evidence>();
  useEffect(() => {
    let alive = true;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((x) => alive && set(x))
      .catch(() => alive && set({ report: null, notices: null }));
    return () => {
      alive = false;
    };
  }, [url, w.dates.reportsVersion, w.dates.config.feed.notices]);
  const industry = sec(w.d, s);
  if (!data)
    return (
      <div className="card pad">
        <Empty>正在核对 {s.name} 的报表和公告…</Empty>
      </div>
    );
  const r = data.report;
  const filings = data.notices;
  const nameByMonth: Record<string, [string, RegExp]> = {
    "03": ["一季度", /一季度报告|第一季度报告/],
    "06": ["上半年", /半年度报告|半年报/],
    "09": ["前三季度", /三季度报告|第三季度报告/],
    "12": ["全年", /年度报告|年报/],
  };
  const period = r ? nameByMonth[r.period.slice(5, 7)] : null;
  const original = filings?.find(
    (x) =>
      r &&
      x.title.includes(r.period.slice(0, 4)) &&
      period?.[1].test(x.title) &&
      !x.title.includes("摘要"),
  );
  const list = w.dates.config.feed.notices ? (
    <section className="card pad">
      <div className="cardhead">
        <h2>公司公告与原文</h2>
        <span className="muted f13">截至 {w.d.date} 15:00 · 东方财富</span>
      </div>
      {filings?.length ? (
        filings.slice(0, events ? 15 : 4).map((x) => (
          <div key={x.url}>
            <a
              className="filing"
              href={x.url}
              target="_blank"
              rel="noreferrer"
              key={x.url}
            >
              <span className="num muted f13">
                {x.dateOnly
                  ? x.time.slice(0, 10) + " · 仅日期"
                  : x.time.slice(0, 16)}
              </span>
              <span className="grow">{x.title}</span>
              <ArrowUpRight size={15} />
            </a>
            {events && (
              <div className="eventRow">
                <span className="muted">
                  {x.base ? "披露前收盘 " + x.base : "披露前缺少连续行情"}
                </span>
                {x.base &&
                  [1, 3, 5].map((n) => {
                    const point = x.after?.[n],
                      value = point?.rows[s.code];
                    return (
                      <span key={n} title={point?.date}>
                        后 {n} 日　
                        {!point ? (
                          "未到期"
                        ) : !value ? (
                          "不可比"
                        ) : (
                          <>
                            <b className={tone(value[0])}>{signed(value[0])}</b>
                            　同行 {signed(value[1])}
                          </>
                        )}
                      </span>
                    );
                  })}
                {levels && (
                  <button
                    className="link push"
                    onClick={() => {
                      const prior = w.personal.find(
                        (t) => t.watch?.url === x.url && t.date === w.d.date,
                      );
                      if (prior) {
                        w.setSavedId(prior.id);
                        w.go("track");
                      } else
                        w.save(
                          x.title.includes(s.name)
                            ? x.title
                            : s.name + " · " + x.title,
                          "watch",
                          {
                            ...levels,
                            event: x.title,
                            published: x.dateOnly
                              ? x.time.slice(0, 10)
                              : x.time,
                            url: x.url,
                          },
                        );
                    }}
                  >
                    {w.personal.some(
                      (t) => t.watch?.url === x.url && t.date === w.d.date,
                    )
                      ? "查看公告跟踪"
                      : "跟踪此公告"}
                  </button>
                )}
              </div>
            )}
          </div>
        ))
      ) : (
        <p className="note">
          {filings === null
            ? "公告源暂未返回，财务摘要仍可独立查看。"
            : "本次查询区间内未找到可见公告。"}
        </p>
      )}
      <p className="note mt12">
        {events &&
          "从披露前最后一个收盘起算，仅统计截至研究日的可比收益。同行为当时行业成员的收益中位数。跟踪从本次研究日开始，保留公告及观察线。"}
        最近 110
        日内的公告，按公开时间倒序。公告与股价同日变化不能直接证明因果关系。
      </p>
    </section>
  ) : null;
  if (events) return list;
  if (!r)
    return (
      <>
        <div className="card pad">
          <Empty>该研究日没有可用的报表摘要</Empty>
        </div>
        {list}
      </>
    );
  const cur = r.current,
    old = r.prior;
  const p = yoy(cur.profit, old.profit),
    c = yoy(cur.cash, old.cash);
  const gap =
    p != null &&
    p > 0 &&
    cur.cash != null &&
    old.cash != null &&
    cur.cash < old.cash;
  const rev = yoy(cur.revenue, old.revenue);
  const pressures = (
    [
      ["应收账款", yoy(cur.receivables, old.receivables)],
      ["存货", yoy(cur.inventory, old.inventory)],
    ] as const
  )
    .filter(([, v]) => v != null && rev != null && v > rev)
    .map(([t]) => t);
  const info =
    cur.cash != null &&
    cur.profit != null &&
    old.cash != null &&
    old.profit != null;
  const compare = () =>
    w.compare([
      s,
      ...w.d.stocks
        .filter(
          (t) =>
            t.code !== s.code && t.sector === s.sector && t.revenue != null,
        )
        .sort((a, b) => b.revenue! - a.revenue!)
        .slice(0, 2),
    ]);
  const filter = () => {
    w.reset({
      ...fresh(false),
      text: "同行中连续三年经营现金流为正的公司",
      industry: s.sector!,
      rules: [clause("positive")],
    });
    w.go("screen");
  };
  const names = r.years.map((y) => y + " 年");
  const peerPe = w.d.stocks
    .filter((x) => x.sector === s.sector && x.pe != null && x.pe > 0)
    .map((x) => x.pe!)
    .sort((a, b) => a - b);
  const median = peerPe.length
    ? (peerPe[Math.floor((peerPe.length - 1) / 2)] +
        peerPe[Math.floor(peerPe.length / 2)]) /
      2
    : null;
  return (
    <>
      <div className="insight">
        <Ai />
        <div className="grow">
          <b>
            {s.name} · {r.period.slice(0, 4)} 年{period?.[0]}　
          </b>
          {info ? (
            <>
              归母净利润
              {p != null
                ? "同比 " + signed(p, 1)
                : change(cur.profit, old.profit)}
              ，经营现金流
              {c != null ? "同比 " + signed(c, 1) : change(cur.cash, old.cash)}
              。
              {gap
                ? pressures.length
                  ? pressures.join("和") +
                    "增速超过营业总收入，可继续核对回款与周转。"
                  : "利润与经营现金流变化方向不同，需回查现金流量表。"
                : ""}
            </>
          ) : (
            "当前来源缺少截止日前可见的同期间完整数据，下表仅列已知项目。"
          )}
        </div>
        {original && (
          <a
            target="_blank"
            rel="noreferrer"
            className="link"
            href={original.url}
          >
            <FileText size={15} />
            核对报告原文
          </a>
        )}
      </div>
      <div className="grid sides">
        <div className="card pad">
          <div className="cardhead">
            <h2>财务变化</h2>
            <span className="muted f13">同期间 · 亿元</span>
          </div>
          <div className="tablebox">
            <table className="compact">
              <thead>
                <tr>
                  <th className="left">报告项目</th>
                  <th>{r.period}</th>
                  <th>{r.previous}</th>
                  <th>同比</th>
                  <th>公告日 · 本期 / 同期</th>
                </tr>
              </thead>
              <tbody>
                {facts.map(([k, t, stmt]) => (
                  <tr key={k}>
                    <td className="left">{t}</td>
                    <td className="bold">
                      {fmt(
                        cur[k],
                        cur[k] != null && Math.abs(cur[k]) < 0.01 ? 4 : 2,
                      )}
                    </td>
                    <td>{fmt(old[k])}</td>
                    <td className={tone(yoy(cur[k], old[k]))}>
                      {change(cur[k], old[k])}
                    </td>
                    <td className="muted">
                      {cur.published[stmt] || "—"}
                      <div className="hint f12">
                        {old.published[stmt] || "—"}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note mt12">
            来源为东方财富报表摘要。仅用公告日早于研究日的记录。历史回放只取当时可见的版本，缺失原版时保留空值。负基数以变化方向表示。
          </p>
        </div>
        <div className="card pad">
          <div className="cardhead">
            <h2>估值与同行</h2>
            {industry && <Link onClick={compare}>对比同行</Link>}
          </div>
          {(
            [
              ["市盈率 TTM", s.pe != null && s.pe <= 0 ? "亏损" : fmt(s.pe)],
              ["同行市盈率中位数", fmt(median)],
              ["市净率", fmt(s.pb)],
              [
                "现金流 / 归母净利润",
                fmt(
                  cur.profit != null && cur.profit > 0 && cur.cash != null
                    ? cur.cash / cur.profit
                    : null,
                ),
              ],
              [
                "同行营收前 · " + (w.d.finance?.period || r.period),
                s.revenueRank != null ? fmt(s.revenueRank, 1) + "%" : "—",
              ],
            ] as const
          ).map(([t, v]) => (
            <div className="split mt12" key={t}>
              <span className="muted">{t}</span>
              <b>{v}</b>
            </div>
          ))}
          <div className="note mt16">
            {industry?.name} ·
            同行市盈率剔除非正值。利润与经营现金流的归属口径有差异。
          </div>
        </div>
      </div>
      <div className="grid sides">
        <div className="card pad">
          <div className="cardhead">
            <h2>完整年度经营现金流</h2>
            <span className="muted f13">亿元</span>
          </div>
          {r.annual.some((n) => n != null) ? (
            <Chart
              height={180}
              option={{
                grid: { left: 65, top: 24, bottom: 32, right: 14 },
                xAxis: { type: "category", data: names },
                yAxis: {
                  type: "value",
                  splitLine: { lineStyle: { color: "#e9edf6" } },
                },
                series: [
                  {
                    name: "经营活动现金流量净额",
                    type: "bar",
                    barMaxWidth: 54,
                    data: r.annual.map((v) =>
                      v == null
                        ? null
                        : {
                            value: +fmt(v),
                            label: {
                              show: true,
                              position: v >= 0 ? "top" : "bottom",
                            },
                            itemStyle: { color: v > 0 ? "#4778ef" : "#97a7c7" },
                          },
                    ),
                  },
                ],
              }}
            />
          ) : (
            <p className="note">三份年报均缺少可见的历史版本。</p>
          )}
          <div className="row gap16 wrap note">
            {r.annual.map((n, i) => (
              <span key={i}>
                {names[i]}　{fmt(n)}{" "}
                <span className="block hint">
                  公告日　{r.annualPublished?.[i] || "—"}
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className="card pad">
          <h2>从这家公司继续</h2>
          <p className="mt16">
            {s.positive == null
              ? "年报不齐，暂不可判断是否连续三年为正。"
              : s.positive
                ? "三个完整年度的经营现金流均为正。"
                : "三个完整年度中有非正值。"}
          </p>
          <p className="note mt12">
            比较范围 · {industry?.name || "行业待核对"}　{names[0]}至 {names[2]}
            ，逐年看经营现金流净额，缺年单列。
          </p>
          <button
            className="btn tinted full mt20"
            disabled={!industry}
            onClick={filter}
          >
            筛出连续三年经营现金流为正的同行
          </button>
          <button
            className="link mt20"
            onClick={() => {
              w.reset({
                ...fresh(false),
                industry: s.sector || "",
                text: "同行中市盈率不高于30倍",
                rules: [clause("pe")],
              });
              w.go("screen");
            }}
          >
            按同行估值筛选 <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
      {list}
    </>
  );
}
