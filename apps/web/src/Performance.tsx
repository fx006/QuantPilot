import { useState, useEffect } from "react";
import {
  Day,
  Query,
  Security,
  median,
  fmt,
  signed,
  summary,
  dual,
  results,
  boardComparison,
  difference,
  tone,
} from "./research";
import { Props, Work, Link, Seg, getDay } from "./common";
export type Forward = Record<
  number,
  { date: string; rows: Record<string, [number, number | null]> }
>;
type Group = { label: string; rows: Security[] };
type Sample = { day: Day; groups: Group[]; after: Forward };
function groups(d: Day, q: Query) {
  return [
    { label: "原名单", rows: results(d, q).rows },
    ...(dual(q) ? boardComparison(d, q).groups : []),
  ];
}
async function batch(day: Day, q: Query): Promise<Sample> {
  const list = groups(day, q);
  const codes = [...new Set(list.flatMap((g) => g.rows.map((s) => s.code)))];
  const res = await fetch("/api/forward/" + day.date, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(codes),
  });
  if (!res.ok) throw Error("未取得后续行情。");
  return { day, groups: list, after: await res.json() };
}
function numbers(set: Sample[], index: number, n: number, cost = 0) {
  const returns: number[] = [],
    excess: number[] = [];
  let total = 0;
  for (const x of set) {
    const point = x.after[n];
    if (!point) continue;
    for (const stock of x.groups[index].rows) {
      total++;
      const pair = point.rows[stock.code];
      if (!pair) continue;
      const value = pair[0] - cost / 100;
      returns.push(value);
      if (pair[1] != null) excess.push(value - pair[1]);
    }
  }
  return {
    total,
    valid: returns.length,
    peerCount: excess.length,
    excess: median(excess),
    mid: median(returns),
    rate: returns.length
      ? (100 * returns.filter((v) => v > 0).length) / returns.length
      : null,
    mean: returns.length
      ? returns.reduce((a, b) => a + b, 0) / returns.length
      : null,
  };
}
const horizons = [1, 3, 5];
function Head({ label, cost = 0 }: { label: string; cost?: number }) {
  return (
    <thead>
      <tr>
        <th className="left">{label}</th>
        <th>有效 / 入选</th>
        <th>平均收益</th>
        <th>收益中位数</th>
        <th>{cost ? "盈利占比" : "上涨占比"}</th>
        <th>超额中位数</th>
      </tr>
    </thead>
  );
}
function Cells({ values: x }: { values: ReturnType<typeof numbers> }) {
  return (
    <>
      <td>
        {x.valid} / {x.total}
      </td>
      <td className={tone(x.mean)}>{signed(x.mean)}</td>
      <td className={tone(x.mid)}>{signed(x.mid)}</td>
      <td>{x.rate == null ? "—" : fmt(x.rate, 1) + "%"}</td>
      <td className={tone(x.excess)}>
        {signed(x.excess, 2, " pp")}
        {x.peerCount !== x.valid && (
          <small className="block">{x.peerCount} 只有同行数据</small>
        )}
      </td>
    </>
  );
}
function Ranking({
  set,
  n,
  cost,
  select,
}: {
  set: Sample[];
  n: number;
  cost: number;
  select?: (i: number) => void;
}) {
  if (!set.length) return null;
  const stats = set[0].groups.map((g, i) => ({
    g,
    x: numbers(set, i, n, cost),
    i,
  }));
  const both = stats[2]?.x,
    trend = stats[1]?.x,
    momentum = stats[3]?.x;
  return (
    <>
      <div className="tablebox mt12">
        <table className="outcome">
          <Head label="原始分组" cost={cost} />
          <tbody>
            {stats.map(({ g, x, i }) => (
              <tr key={g.label}>
                <td className="left">
                  {select && i ? (
                    <Link onClick={() => select(i - 1)}>{g.label}</Link>
                  ) : (
                    <b>{g.label}</b>
                  )}
                </td>
                <Cells values={x} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {both?.mid != null && trend?.mid != null && momentum?.mid != null && (
        <div className="insight mt12">
          后 {n} 日，两榜都有组的收益中位数
          {both.mid > Math.max(trend.mid, momentum.mid)
            ? "最高"
            : both.mid < Math.min(trend.mid, momentum.mid)
              ? "最低"
              : "未同时领先两个单榜组"}
          。相对仅趋势组 {signed(both.mid - trend.mid, 2, " 个百分点")}
          ，相对仅动量组 {signed(both.mid - momentum.mid, 2, " 个百分点")}。
        </div>
      )}
    </>
  );
}
const basis =
  "按入选日收盘至目标交易日可比收盘计算。原成员固定，移出仍计入。起止日停牌或缺价不计，超额取各股相对入选日行业成员同期收益中位数的差值。";
export function useOutcome(w: Work, q: Query, day: Day, enabled: boolean) {
  const [data, set] = useState<Sample>(),
    [error, fail] = useState("");
  const [n, period] = useState(1);
  useEffect(() => {
    if (!enabled || w.demo) return;
    let live = true;
    set(undefined);
    fail("");
    batch(day, q)
      .then((r) => live && set(r))
      .catch(() => live && fail("未取得复盘数据。"));
    return () => {
      live = false;
    };
  }, [day, q, enabled, w.demo]);
  const point = data?.after[n];
  return { data, point, n, period, error };
}
export function ForwardView({
  w,
  info,
  q,
  select,
}: {
  w: Work;
  info: ReturnType<typeof useOutcome>;
  q: Query;
  select?: (i: number) => void;
}) {
  const { data, n, point, period, error } = info;
  if (w.demo) return <p className="note">切换到真实行情可复盘入选后表现。</p>;
  if (!data) return <p className="note">{error || "正在读取后续交易日…"}</p>;
  return (
    <div className="mt16">
      <div className="split wrap">
        <Seg
          idx={horizons.indexOf(n)}
          set={(i) => period(horizons[i])}
          labels={horizons.map((t) => "后 " + t + " 日")}
        />
        <small className="muted">
          {data.day.date} → {point?.date || "未到期"}
        </small>
      </div>
      {point ? (
        <Ranking set={[data]} n={n} cost={0} select={select} />
      ) : (
        <div className="paper mt12">
          当前区间尚无第 {n} 个后续交易日，保留原分组。
        </div>
      )}
      <p className="note mt12">{basis} 单期复盘，未扣费用。</p>
      {point && <Rescreen w={w} sample={data} q={q} date={point.date} />}
    </div>
  );
}
function Rescreen({
  w,
  sample,
  q,
  date,
}: {
  w: Work;
  sample: Sample;
  q: Query;
  date: string;
}) {
  const [day, set] = useState<Day>();
  useEffect(() => {
    let live = true;
    getDay(date)
      .then((d) => live && set(d))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [date]);
  if (day?.date !== date)
    return <p className="note mt8">读取同条件重筛结果…</p>;
  const rows = results(day, q).rows,
    base = sample.groups[0].rows;
  const delta = difference(base, rows);
  return (
    <div className="paper mt12 f13 split wrap">
      <div>
        <b>
          原名单 {base.length} 只　同条件重筛 {rows.length} 只
        </b>
        <p className="note">
          新进 {delta.added.length} · 移出 {delta.removed.length} · 留存{" "}
          {delta.kept.length}
        </p>
      </div>
      <Link
        onClick={() => {
          w.reset(q);
          w.go("screen");
          w.onDate(date);
        }}
      >
        查看 {date} 名单
      </Link>
    </div>
  );
}
export function Backtest({ w }: Props) {
  const [n, period] = useState(1),
    [fee, cost] = useState(0);
  const pool = w.options;
  const [first, begin] = useState(pool[0]),
    [last, end] = useState(pool.at(-1)!);
  const [run, set] = useState<{ samples: Sample[]; query: Query }>();
  const [progress, update] = useState(""),
    [message, fail] = useState("");
  const [group, pick] = useState(0);
  const [boards, useBoards] = useState(false);
  const q = boards
    ? {
        ...w.q,
        methods: ["trend", "momentum"] as Query["methods"],
        union: true,
      }
    : w.q;
  const dates = pool.filter((d) => d >= first && d <= last);
  async function start() {
    const samples: Sample[] = [];
    set(undefined);
    pick(0);
    fail("");
    try {
      for (const d of dates) {
        update("复盘 " + d);
        samples.push(await batch(await getDay(d), q));
      }
      set({ samples, query: q });
    } catch {
      fail("历史行情未取得，请检查当前区间。");
    } finally {
      update("");
    }
  }
  const finished = run?.samples.filter((s) => s.after[n]) || [];
  const chooser = (t: string, val: string, change: (s: string) => void) => (
    <select
      aria-label={t}
      value={val}
      onChange={(e) => {
        change(e.target.value);
        set(undefined);
      }}
    >
      {pool.map((d) => (
        <option key={d}>{d}</option>
      ))}
    </select>
  );
  if (w.demo)
    return (
      <section className="card pad">
        示例区间不作历史回测，请切换到真实行情。
      </section>
    );
  return (
    <section className="card pad">
      <div className="cardhead wrap">
        <h2>历史回测 · 固定入选名单</h2>
        <Link onClick={() => w.go("screen")}>编辑选股条件</Link>
      </div>
      {!dual(w.q) && (
        <Seg
          labels={["当前研究", "普通条件 + 双榜并集"]}
          idx={+boards}
          set={(i) => {
            useBoards(!!i);
            set(undefined);
          }}
        />
      )}
      <p className="note mt8">
        {summary(q)}　{w.d.sectors.find((s) => s.id === q.industry)?.name}　
        {q.local ? "行业重排" : "保留原榜"}
      </p>
      {q.subset ? (
        <p className="paper mt12">
          当前限定了固定名单。请在选股页解除范围后回测，避免用后来选中的股票回填过去。
        </p>
      ) : (
        <>
          <div className="row gap12 mt16 wrap f13">
            选股日 {chooser("首个选股日", first, begin)} 至{" "}
            {chooser("最后选股日", last, end)}
            <Seg
              labels={horizons.map((k) => "后 " + k + " 日")}
              idx={horizons.indexOf(n)}
              set={(i) => period(horizons[i])}
            />
            <label className="row gap6">
              往返费用{" "}
              <input
                className="costInput"
                aria-label="往返费用基点"
                type="number"
                min={0}
                value={fee}
                onChange={(e) => cost(Math.max(0, +e.target.value))}
              />{" "}
              基点
            </label>
            <button
              className="btn primary push"
              disabled={!!progress || !dates.length}
              onClick={start}
            >
              {progress || "运行回测"}
            </button>
          </div>
          <p className="note mt12">
            {basis} 费用按每笔收益减去往返基点计算，100 基点为 1
            个百分点。各期按股票与选股日计样本，区间可重叠。
          </p>
          {message && <p>{message}</p>}
          {run && (
            <>
              <h3 className="mt20">
                合计 {run.samples.length} 个选股日 · 已到期 {finished.length} 期
              </h3>
              {finished.length > 0 && (
                <Ranking set={finished} n={n} cost={fee} />
              )}
              <div className="split mt20">
                <h3>分日结果</h3>
                <Seg
                  idx={group}
                  set={pick}
                  labels={run.samples[0].groups.map((g) => g.label)}
                />
              </div>
              <div className="tablebox mt12">
                <table>
                  <Head label="选股日 → 复核日" cost={fee} />
                  <tbody>
                    {run.samples.map((x) => (
                      <tr key={x.day.date}>
                        <td className="left">
                          <Link
                            onClick={() => {
                              w.reset(run.query);
                              w.go("screen");
                              w.onDate(x.day.date);
                            }}
                          >
                            {x.day.date} → {x.after[n]?.date || "待复核"}
                          </Link>
                        </td>
                        {x.after[n] ? (
                          <Cells values={numbers([x], group, n, fee)} />
                        ) : (
                          <td colSpan={5}>
                            {x.groups[group].rows.length} 只，未到期
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="note mt12">
                各日按当时公开的财报筛选，缺报不作零值。
                {[...new Set(run.samples.map((x) => x.day.finance?.period))]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
