import { useEffect, useState } from "react";
import {
  Bookmark,
  ChartSpline,
  ChartPie,
  Table2,
  ChevronDown,
  Plus,
  ArrowUpDown,
  Check,
  RotateCcw,
  GitCompareArrows,
  SlidersHorizontal,
  LayoutGrid,
  Sparkles,
  X,
  ArrowUpRight,
} from "lucide-react";
import {
  Props,
  Work,
  Link,
  Seg,
  Modal,
  Ask,
  Choice,
  Empty,
  DateBtn,
  SmallName,
  Change,
  useBars,
  Ai,
} from "./common";
import {
  clause,
  Clause,
  Sort,
  Key,
  fields,
  methods,
  Method,
  results,
  difference,
  rank,
  score,
  fmt,
  signed,
  sec,
  summary,
  explain,
  ruleLabel,
  ruleGroups,
  methodLabel,
  withLimit,
  limit,
  stageList,
  methodHit,
  boardComparison,
  studyStocks,
  changeReason,
  transfers,
  retainedReason,
  periodShift,
  Security,
} from "./research";
import { ForwardView, useOutcome } from "./Performance";
import { prefs } from "./preferences";
import { Paths, Spark } from "./Charts";
const descriptions: Record<Method, string> = {
  trend:
    "行业分位 30%、20 日行业超额分位 30%、60 日高点强度分位 20%、成交额活跃度分位 20%。行业分位直接赋给成员，行业内重排仅重算后三项。",
  momentum:
    "与四因子趋势共用同日同池的合格证券，仅按 20 个交易日可比收益降序排列。",
  pull: "昨日 MA5 > MA10 > MA20，且 MA20 较五日前抬升。今日跌 1% 至 5%，收盘距 MA10 不超过 2% 且不低于 MA20，成交量不超过此前五日中位数的 70%。",
  panic:
    "5 日跌幅至少 12%，最低价不高于昨收 94%，收盘不低于最低价的 102% 且不高于昨收的 97%，量比至少 1.5。",
  event:
    "仅看与公司直接相关的进展。趋势与事件求交时先截取原榜前 K 名，不补空位。当前仅示例有事件记录。",
  quality:
    "最近三个连续完整年报的经营现金流净额均为正。缺一年即单列为资料不足。",
  value: "市盈率 TTM 不高于 30 倍，亏损或无法计算的公司单列为不可比较。",
};
const methodKeys = Object.keys(methods) as Method[];
export function useMethod(w: Work, m: Method, only: boolean) {
  if (!w.demo && (m === "event" || (m === "quality" && !w.d.finance)))
    return w.open("missing");
  const q = w.q;
  w.apply({
    ...q,
    text: only ? methods[m] : q.text,
    rules: only ? [] : q.rules,
    methods: only
      ? [m]
      : q.methods.includes(m)
        ? q.methods.filter((x) => x !== m)
        : [...q.methods, m],
  });
  if (only) {
    w.remember();
    w.setSort("original");
    w.setView(0);
  }
  if (w.page !== "screen") {
    w.setMode(1);
    w.go("screen");
  }
}
function MethodBar({ w }: Props) {
  const [cur, select] = useState<Method>(w.q.methods[0] || "trend");
  const q = w.q;
  return (
    <div className="col gap12">
      <div className="row wrap gap10">
        {methodKeys.map((m) => (
          <button
            className={"chip " + (m === cur ? "active" : "")}
            key={m}
            onClick={() => select(m)}
          >
            {methods[m]}
            {q.methods.includes(m) && <Check size={14} />}
          </button>
        ))}
        <button className="chip" onClick={() => w.open("models")}>
          三日概率 V1
        </button>
      </div>
      <div className="methodbox split wrap">
        <div className="grow">
          <b>{methods[cur]}</b>　
          <span className="muted f13">
            {cur === "trend" && q.weights
              ? "个人方案 · 行业强度、行业超额、距高点位置、成交额活跃度依次为 " +
                q.weights.join("%、") +
                "%。原版排名可在入选依据中核对。"
              : descriptions[cur]}
          </span>
        </div>
        <div className="row">
          <button className="btn" onClick={() => useMethod(w, cur, false)}>
            {q.methods.includes(cur) ? "移出当前条件" : "应用到当前结果"}
          </button>
          <button
            className="btn primary"
            onClick={() => useMethod(w, cur, true)}
          >
            查看当日名单
          </button>
        </div>
      </div>
      <div className="row gap16 wrap">
        {(["trend", "momentum"] as const)
          .filter((m) => cur === m || q.methods.includes(m))
          .map((m) => (
            <label key={m} className="row gap6 f13 muted">
              {methods[m]}前
              <select
                value={limit(q, m)}
                aria-label={methods[m] + "榜单数量"}
                onChange={(e) => w.apply(withLimit(q, m, +e.target.value))}
              >
                {[...new Set([3, 5, 10, 20, 50, limit(q, m)])]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <option key={n}>{n}</option>
                  ))}
              </select>
              名
            </label>
          ))}
        <Link
          onClick={() => {
            w.remember();
            w.apply({
              ...q,
              methods: ["trend", "momentum"],
              union: q.union,
            });
            w.setView(0);
          }}
        >
          对照趋势与动量
        </Link>
        <Link onClick={() => w.go("lab")} gray>
          规则与历史研究
        </Link>
      </div>
    </div>
  );
}
export function Scope({ w }: Props) {
  const [search, set] = useState("");
  const list = w.d.sectors.filter(
    (s) => s.name.includes(search) || s.full.includes(search),
  );
  return (
    <Modal title="比较范围" close={w.close} wide>
      <div className="col gap10">
        <Choice
          title="沪深 A 股"
          desc="取消行业过滤，保留当前条件、勾选及排序"
          click={() =>
            w.apply({ ...w.q, local: false, industry: "", subset: null })
          }
        />
        <input
          type="text"
          autoFocus
          placeholder="查找行业，如电子"
          value={search}
          onChange={(e) => set(e.target.value)}
        />
        {list.map((s) => (
          <div className="split watchrow wrap" key={s.id}>
            <div>
              <b>{s.name}</b>
              <div className="note">
                {s.full} · {s.count} 家可比
              </div>
            </div>
            <div className="row">
              <button
                className={
                  "btn small " +
                  (prefs.rules.scope === "全市场排名" ? "tinted" : "")
                }
                onClick={() =>
                  w.apply({ ...w.q, industry: s.id, local: false })
                }
              >
                只看{s.name}
              </button>
              <button
                className={
                  "btn small " +
                  (prefs.rules.scope === "行业内重排" ? "tinted" : "")
                }
                onClick={() => w.apply({ ...w.q, industry: s.id, local: true })}
              >
                行业内重排
              </button>
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}
export function Editor({ w }: Props) {
  const i = w.panel.index,
    old = i === undefined ? null : w.q.rules[i];
  const [r, set] = useState<Clause>(old || clause("r1"));
  const [cat, change] = useState(w.panel.id || fields[r.key][0]);
  const desc = fields[r.key];
  const demoOnly =
    !w.demo &&
    (r.key === "event" ||
      (!w.d.finance && ["positive", "income"].includes(r.key)));
  const fixed = ["pull", "leader", "income"].includes(r.key);
  function apply() {
    const updated = [...w.q.rules];
    if (i === undefined) updated.push(r);
    else updated[i] = { ...r, orGroup: old?.orGroup };
    w.apply({ ...w.q, rules: updated });
  }
  return (
    <Modal title={old ? "编辑筛选条件" : "添加筛选条件"} close={w.close} wide>
      <div className="row wrap gap12">
        {["行情", "技术", "财务", "行业", "事件"].map((c) => (
          <button
            key={c}
            className={"chip " + (cat === c ? "active" : "")}
            onClick={() => change(c)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="row wrap gap10 mt16">
        {(Object.keys(fields) as Key[])
          .filter((k) => fields[k][0] === cat)
          .map((k) => (
            <button
              key={k}
              className={"chip " + (k === r.key ? "active" : "")}
              onClick={() => set(clause(k))}
            >
              {fields[k][1]}
            </button>
          ))}
      </div>
      {["leader", "income"].includes(r.key) && (
        <div className="mt16">
          <Seg
            labels={["价格领先", "经营规模领先"]}
            idx={r.key === "income" ? 1 : 0}
            set={(i) => set(clause(i ? "income" : "leader", r.value))}
          />
        </div>
      )}
      <div className="paper mt20">
        <div className="row wrap gap12">
          <b>{desc[1]}</b>
          {typeof desc[3] === "number" ? (
            <>
              {fixed ? (
                <span>{r.op}</span>
              ) : (
                <select
                  aria-label="运算符"
                  value={r.op}
                  onChange={(e) =>
                    set({ ...r, op: e.target.value as Clause["op"] })
                  }
                >
                  {["≥", ">", "≤", "<", "="].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              )}
              <input
                type="number"
                aria-label="阈值"
                value={r.value}
                step="any"
                onChange={(e) =>
                  set({
                    ...r,
                    value: e.target.value === "" ? "" : +e.target.value,
                  })
                }
              />
              {desc[2]}
            </>
          ) : (
            <select
              aria-label="指标值"
              value={r.value}
              onChange={(e) => set({ ...r, value: e.target.value })}
            >
              {(r.key === "board"
                ? ["主板", "创业板", "科创板"]
                : r.key === "stage"
                  ? stageList
                  : r.key === "event"
                    ? ["全部", "中标", "签约", "交付", "收入确认", "业绩快报"]
                    : ["是", "否"]
              ).map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          )}
        </div>
        {r.key === "pull" && (
          <>
            <p className="mt16 f13">
              {descriptions.pull.split("成交量不超过")[0]}成交量上限按此前 5
              日的中位数计算。
            </p>
            <div className="row mt12">
              {[60, 70, 80].map((n) => (
                <button
                  key={n}
                  className="btn small"
                  onClick={() => set({ ...r, value: n })}
                >
                  ≤ {n}%
                </button>
              ))}
            </div>
          </>
        )}
        {r.key === "income" && (
          <p className="mt12 f13">
            按 {w.d.finance?.period ?? "2026-09-30"}{" "}
            同期营业总收入在有数据的同行中排名。仅替换此条规则。
          </p>
        )}
        {demoOnly && (
          <p className="mt12 amber">
            历史日线未包含该资料，当前只能在评审示例中使用。
          </p>
        )}
      </div>
      <div className="modalactions">
        {old && (
          <button
            className="btn"
            onClick={() =>
              w.apply({ ...w.q, rules: w.q.rules.filter((_, j) => j !== i) })
            }
          >
            删除条件
          </button>
        )}
        <button className="btn" onClick={w.close}>
          取消
        </button>
        <button
          disabled={demoOnly || r.value === ""}
          className="btn primary"
          onClick={apply}
        >
          应用条件
        </button>
      </div>
    </Modal>
  );
}
export function Proof({ w }: Props) {
  const s = w.map.get(w.panel.id!)!;
  const q = w.q;
  return (
    <Modal title={s.name + " · 命中依据"} close={w.close} drawer>
      <div className="paper">
        <b>
          {sec(w.d, s)?.name}　{w.d.date}
        </b>
        <p className="note mt4">
          {q.local ? "行业内重排" : "保留全市场原榜"} · {w.d.source}
        </p>
      </div>
      {explain(s, q, w.demo).map((r, i) => (
        <div key={i} className="mt20">
          <div className="split">
            <b>{r.label}</b>
            <span className={"tag " + (r.pass ? "blue" : "")}>
              {r.pass == null ? "资料不足" : r.pass ? "命中" : "未命中"}
            </span>
          </div>
          <p className="mt4">
            {r.value == null
              ? ""
              : typeof r.value === "number"
                ? fmt(r.value) + r.unit
                : r.value}
            {r.label.startsWith("缩量") &&
              " · 今日 " +
                signed(s.r1) +
                "，收盘 " +
                fmt(s.close) +
                "，MA10 为 " +
                fmt(s.ma10) +
                "，MA20 为 " +
                fmt(s.ma20) +
                "，昨日多头排列及抬升条件" +
                (s.ordered ? "成立" : "不足")}
          </p>
        </div>
      ))}
      <div className="rule" />
      <h3>同池两种方法</h3>
      <p className="mt12">
        {q.weights ? "个人趋势" : "四因子趋势"}第 {rank(s, q, "trend") ?? "—"}{" "}
        名，综合分 {fmt(score(s, q), 1)}。
        {q.weights && <>原版趋势第 {q.local ? s.localTrend : s.trend} 名。</>}
        纯动量第 {rank(s, q, "momentum") ?? "—"} 名，20 日收益 {signed(s.r20)}。
      </p>
      <p className="note mt12">
        行业强度分位 {fmt(s.sectorScore, 1)}，贡献{" "}
        {fmt(((s.sectorScore || 0) * (q.weights?.[0] ?? 30)) / 100, 1)}{" "}
        分。行业超额 {signed(s.excess, 2, " pp")}，当前距 60
        日最高收盘的相对位置 {fmt((s.highRatio || 0) * 100, 1)}%，成交额活跃度{" "}
        {fmt(s.activity)} 倍。
      </p>
      <div className="modalactions">
        <button className="btn primary" onClick={() => w.inspect(s.code)}>
          研究这家公司 <ArrowUpRight size={16} />
        </button>
      </div>
    </Modal>
  );
}
export function BoardDetail({ w }: Props) {
  const { groups } = boardComparison(w.d, w.q);
  const [tab, setTab] = useState(w.panel.index ?? 1);
  const [count, show] = useState(30);
  const group = groups[tab];
  const [after, setAfter] = useState(w.panel.id === "after" ? 1 : 0);
  const info = useOutcome(w, w.q, w.d, !!after);
  return (
    <Modal wide title="同池对照 · 两榜差异" close={w.close}>
      <p className="muted f13">
        {w.d.date}　{methodLabel(w.q, "trend")}　/　
        {methodLabel(w.q, "momentum")}
      </p>
      <p className="note mt8">
        分别截榜后应用相同筛选条件，按原始分组核对成员。
      </p>
      <div className="mt12">
        <Seg idx={after} set={setAfter} labels={["入选时特征", "入选后表现"]} />
      </div>
      {after ? (
        <ForwardView
          w={w}
          q={w.q}
          info={info}
          select={(i) => {
            setTab(i);
            show(30);
          }}
        />
      ) : (
        <div className="tablebox mt12">
          <table>
            <thead>
              <tr>
                <th className="left">分组</th>
                <th>公司</th>
                <th>20 日收益</th>
                <th>20 日行业超额</th>
                <th>成交额活跃度</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g, i) => (
                <tr key={g.label} className={tab === i ? "selected" : ""}>
                  <td className="left">
                    <Link
                      onClick={() => {
                        setTab(i);
                        show(30);
                      }}
                    >
                      {g.label}
                    </Link>
                  </td>
                  <td>{g.rows.length} 只</td>
                  <td>{signed(g.r20)}</td>
                  <td>{signed(g.excess, 2, " pp")}</td>
                  <td>{g.activity == null ? "—" : fmt(g.activity) + " 倍"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="split mt20">
        <h3>
          {group.label} · {group.rows.length} 只
        </h3>
        <Link onClick={() => w.go("lab")}>多期历史回测</Link>
      </div>
      {group.rows.length ? (
        <div className="tablebox mt8">
          <table>
            <thead>
              <tr>
                <th className="left">公司</th>
                <th>行业</th>
                <th>趋势排名</th>
                <th>动量排名</th>
                <th>20 日收益</th>
                <th>行业超额</th>
                {!!after && <th>后 {info.n} 日</th>}
              </tr>
            </thead>
            <tbody>
              {group.rows.slice(0, count).map((s) => (
                <tr key={s.code}>
                  <td className="left">
                    <SmallName w={w} s={s} />
                  </td>
                  <td>{sec(w.d, s)?.name ?? "—"}</td>
                  <td>{rank(s, w.q, "trend") ?? "—"}</td>
                  <td>{rank(s, w.q, "momentum") ?? "—"}</td>
                  <td>{signed(s.r20)}</td>
                  <td>{signed(s.excess, 2, " pp")}</td>
                  {!!after && <td>{signed(info.point?.rows[s.code]?.[0])}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {group.rows.length > count && (
            <button className="link mt12" onClick={() => show(count + 30)}>
              查看更多公司
            </button>
          )}
        </div>
      ) : (
        <Empty>当前分组没有公司</Empty>
      )}
    </Modal>
  );
}

export function DiffPanel({ w }: Props) {
  const [tab, setTab] = useState(0);
  const [count, show] = useState(60);
  const same = w.panel.kind === "diff";
  const d = same ? w.d : w.previous;
  const q = same ? w.prior : w.q;
  if (!d || !q) return null;
  const prior = new Map(studyStocks(d, q).map((s) => [s.code, s]));
  const { added, removed, kept } = difference(
    results(d, q).rows,
    w.result.rows,
  );
  const switched = same ? [] : transfers(prior, kept, q);
  const list = [[...added, ...removed], kept, switched][tab];
  return (
    <Modal
      title={same ? "同日条件变化" : "同条件跨日变化"}
      close={w.close}
      wide
    >
      <p>
        {same
          ? w.d.date + "　" + summary(q) + " → " + summary(w.q)
          : d.date + " → " + w.d.date}
      </p>
      <div className="paper mt16">
        新进 {added.length} 只　移出 {removed.length} 只　留存 {kept.length} 只
      </div>
      {!same && (
        <>
          <div className="mt12">
            <Seg
              labels={[
                "新进与移出",
                "留存 " + kept.length,
                ...(switched.length ? ["入选理由变化 " + switched.length] : []),
              ]}
              idx={tab}
              set={setTab}
            />
          </div>
          <p className="note mt8">{periodShift(d, w.d, q)}</p>
        </>
      )}
      {list.slice(0, count).map((s) => {
        if (tab)
          return (
            <div key={s.code} className="watchrow">
              <SmallName w={w} s={s} />
              <small className="muted">
                {retainedReason(prior.get(s.code)!, s, q)}
              </small>
            </div>
          );
        const plus = added.includes(s),
          x = (plus ? prior : w.map).get(s.code);
        const bad =
          same && x
            ? explain(x, plus ? q : w.q, w.demo).filter((r) => !r.pass)
            : [];
        return (
          <div key={s.code} className="watchrow">
            <span className={plus ? "up" : "down"}>
              {plus ? "新进" : "移出"}
            </span>
            <b>{s.name}</b>
            <small className="muted">
              {!same
                ? changeReason(plus ? x : s, plus ? s : x, w.q, w.demo)
                : bad.length
                  ? bad
                      .map(
                        (r) =>
                          r.label +
                          "，实际 " +
                          (typeof r.value === "number"
                            ? fmt(r.value)
                            : (r.value ?? "未知")) +
                          r.unit,
                      )
                      .join(" · ")
                  : "比较范围或样本变化"}
            </small>
          </div>
        );
      })}
      {list.length > count && (
        <button className="link mt12" onClick={() => show(count + 60)}>
          查看更多变化（还有 {list.length - count} 只）
        </button>
      )}
      {same && (
        <div className="modalactions">
          <button className="btn" onClick={() => w.apply(q, false)}>
            撤销本次修改
          </button>
        </div>
      )}
    </Modal>
  );
}
export function Screen({ w }: Props) {
  const { q, d, result, ordered, picked } = w;
  const range = !q.subset ? 0 : q.subsetSource === "picked" ? 1 : 2;
  const [page, setPage] = useState(0);
  const [chartPick, chartSet] = useState(0);
  const group = d.sectors.find((s) => s.id === q.industry);
  const all = ordered.length;
  const size = 20;
  useEffect(() => {
    setPage(0);
  }, [w.sort, w.asc, d, q]);
  const table = ordered.slice(page * size, (page + 1) * size);
  const bars = useBars(
    d.date,
    table.map((t) => t.code),
  );
  const plot = chartPick ? picked : ordered.slice(0, 4);
  const prev =
    w.previous && difference(results(w.previous, q).rows, result.rows);
  const delta = w.prior && difference(results(d, w.prior).rows, result.rows);
  const toggle = (s: Security) =>
    w.setChosen(
      w.chosen.includes(s.code)
        ? w.chosen.filter((c) => c !== s.code)
        : [...w.chosen, s.code],
    );
  const header = (t: string, k: Sort) => (
    <button
      className={"row gap4 push " + (w.sort === k ? "blue" : "")}
      onClick={() => {
        w.setAsc(w.sort === k ? !w.asc : ["trend", "momentum"].includes(k));
        w.setSort(k);
      }}
    >
      {t}
      {w.sort === k ? w.asc ? "↑" : "↓" : <ArrowUpDown size={12} />}
    </button>
  );
  const qty = new Map<string, number>();
  ordered.forEach((s) => {
    const n = sec(d, s)?.name ?? "未分类";
    qty.set(n, (qty.get(n) ?? 0) + 1);
  });
  const quality =
    q.methods.includes("quality") || q.rules.some((r) => r.key === "positive");
  const income = q.rules.some((r) => r.key === "income");
  const hasFinance =
    q.rules.some((r) => ["positive", "pe", "pb"].includes(r.key)) ||
    q.methods.some((m) => ["value", "quality"].includes(m));
  const metrics = [
    ...new Set(
      q.rules
        .map((r) => r.key)
        .filter(
          (
            k,
          ): k is Extract<
            Key,
            `amp${number}` | `excess${string}` | `r${number}`
          > => /^(amp\d+|excess\d*|r(?:3|5|10|20|30))$/.test(k),
        ),
    ),
  ];
  const boards =
    q.methods.length === 2 &&
    q.methods.includes("trend") &&
    q.methods.includes("momentum")
      ? boardComparison(d, q)
      : null;
  const hasEvent =
    q.rules.some((r) => r.key === "event") || q.methods.includes("event");
  return (
    <main className="content stack">
      <div>
        <div className="pagehead">
          <div className="row gap16">
            <h1>智能选股</h1>
            <DateBtn w={w} />
            {w.origin && (
              <button className="link" onClick={w.restore}>
                <RotateCcw size={14} />
                返回原研究
              </button>
            )}
          </div>
          <div className="row gap10">
            <button className="btn" onClick={() => w.go("lab")}>
              <LayoutGrid size={16} />
              策略库
            </button>
            <button className="btn primary" onClick={() => w.open("save")}>
              <Bookmark size={16} />
              保存研究
            </button>
          </div>
        </div>
        <div className="card querybox">
          <Seg
            tabs
            labels={[
              <>
                <Sparkles size={17} />
                AI 选股
              </>,
              <>
                <LayoutGrid size={17} />
                策略选股
              </>,
              <>
                <SlidersHorizontal size={17} />
                条件选股
              </>,
            ]}
            idx={w.mode}
            set={w.setMode}
          />
          <div className="pad">
            {w.mode === 0 ? (
              <>
                <Ask w={w} compact text={q.text} label="解析条件" />
                <div className="row wrap mt12 f13 muted">
                  <span>追问范围</span>
                  <Seg
                    idx={range}
                    set={(i) => {
                      if (i === 1 && !picked.length)
                        return w.setTip("请先勾选公司");
                      w.apply({
                        ...q,
                        subsetSource: i === 1 ? "picked" : "result",
                        subset:
                          i === 1
                            ? picked.map((s) => s.code)
                            : i === 2
                              ? ordered.map((s) => s.code)
                              : null,
                      });
                    }}
                    labels={[
                      "全部范围",
                      "勾选 " + picked.length + " 只",
                      "当前 " + all + " 只",
                    ]}
                  />
                  <span className="note">
                    {w.canUse("interpret")
                      ? "规则快筛可直接执行 · 模型理解先预览条件"
                      : "本地问句解析 · 以可编辑条件为准"}
                  </span>
                  {w.canUse("interpret") && (
                    <button
                      className="link push"
                      onClick={() =>
                        w.open(
                          "intent",
                          "主板或者创业板都可以，排除ST。近三个完整年度经营现金流都是正数，近20天强于同行，看看四因子趋势前100名与纯动量前80名的并集。",
                        )
                      }
                    >
                      试用组合问句 <ArrowUpRight size={14} />
                    </button>
                  )}
                </div>
              </>
            ) : w.mode === 1 ? (
              <MethodBar w={w} />
            ) : (
              <div className="row gap10 wrap">
                <span className="muted f13">添加指标</span>
                {["行情", "技术", "财务", "行业", "事件"].map((c) => (
                  <button
                    key={c}
                    className="btn small"
                    onClick={() => w.open("rule", c)}
                  >
                    <Plus size={14} />
                    {c}
                  </button>
                ))}
                <div className="push">
                  <Seg
                    labels={["且 · 全部满足", "或 · 任意满足"]}
                    idx={q.logic === "and" ? 0 : 1}
                    set={(i) => w.apply({ ...q, logic: i ? "or" : "and" })}
                  />
                </div>
              </div>
            )}
            <div className="row gap10 wrap mt16">
              <span className="muted f13">筛选条件</span>
              <button onClick={() => w.open("scope")} className="chip active">
                {group
                  ? group.name + (q.local ? " · 行业重排" : " · 只看")
                  : "沪深 A 股"}
                <ChevronDown size={14} />
              </button>
              {q.subset && (
                <button
                  className="chip active"
                  onClick={() => w.apply({ ...q, subset: null })}
                >
                  固定范围 {q.subset.length} 只 <X size={14} />
                </button>
              )}
              {ruleGroups(q).map((group, i) => (
                <span key={i} className="row gap6 wrap">
                  {i > 0 && <small className="muted">且</small>}
                  <span
                    className={
                      group.length > 1 ? "orGroup row gap6 wrap" : "row gap6"
                    }
                  >
                    {group.map((r, j) => (
                      <span className="row gap6" key={j}>
                        {j > 0 && <small className="blue">或</small>}
                        <button
                          className="chip active"
                          onClick={() =>
                            w.open("rule", undefined, q.rules.indexOf(r))
                          }
                        >
                          {ruleLabel(r)}
                          <ChevronDown size={14} />
                        </button>
                      </span>
                    ))}
                  </span>
                </span>
              ))}
              {q.methods.length > 1 && (
                <button
                  className="chip"
                  onClick={() => w.apply({ ...q, union: !q.union })}
                >
                  {q.union ? "∪ 并集" : "∩ 交集"}
                  <ChevronDown size={14} />
                </button>
              )}
              {q.methods.map((m) => (
                <button
                  key={m}
                  className="chip active"
                  onClick={() => useMethod(w, m, false)}
                >
                  {methodLabel(q, m)}
                  <X size={13} />
                </button>
              ))}
              <button className="chip add" onClick={() => w.open("rule")}>
                <Plus size={14} />
                添加条件
              </button>
              <button
                className="link gray"
                onClick={() => {
                  w.reset();
                }}
              >
                <RotateCcw size={13} />
                重置
              </button>
              <button
                className="link gray"
                onClick={() =>
                  w.apply({
                    ...q,
                    rules: [],
                    methods: [],
                    subset: null,
                    logic: "and",
                    union: prefs.rules.join === "并集",
                    k: 10,
                    limits: {
                      trend: prefs.rules.trend,
                      momentum: prefs.rules.momentum,
                    },
                    weights:
                      prefs.rules.factor && !w.demo
                        ? [...prefs.rules.weights]
                        : undefined,
                  })
                }
              >
                清空条件
              </button>
            </div>
          </div>
        </div>
      </div>
      {!w.demo && d.finance && (quality || income) && (
        <div className="insight">
          <Ai />
          {quality
            ? "经营现金流净额 · " +
              d.finance.years.join(" / ") +
              " 完整年报，覆盖 " +
              d.finance.coverage +
              " 家"
            : "营业总收入 · " + d.finance.period + "，按可见的同行资料排名"}
          。仅使用早于研究日披露的可见记录。缺年或缺项不推定为零。
        </div>
      )}
      {group && (
        <div className="insight">
          <Ai />
          <span className="grow">
            {q.local
              ? "已在" +
                group.name +
                "行业重排。行业贡献保持不变，其余三项按行业重算。"
              : "仅显示原结果中的" + group.name + "公司，保留全市场排名。"}
          </span>
          <button
            className="link"
            onClick={() => w.apply({ ...q, local: !q.local })}
          >
            {q.local ? "回到原榜" : "在行业内重排"}
          </button>
          <button
            className="link gray"
            onClick={() => w.apply({ ...q, local: false, industry: "" })}
          >
            取消过滤
          </button>
        </div>
      )}
      <div className="card">
        <div className="toolbar">
          <div className="row gap12 wrap">
            <h2>
              匹配 <b className="blue f20">{all}</b> 只
            </h2>
            <i className="divider" />
            <span className="muted f13">
              {group && !q.local
                ? "原榜 " + result.base + " 只"
                : (w.demo ? "示例节选 · " : "") +
                  "未匹配 " +
                  (
                    result.total -
                    result.base -
                    result.unknown
                  ).toLocaleString() +
                  "　资料不足 " +
                  result.unknown}
            </span>
            {delta ? (
              <Link onClick={() => w.open("diff")}>
                改条件　新进 {delta.added.length} · 移出 {delta.removed.length}
              </Link>
            ) : (
              prev && (
                <Link onClick={() => w.open("dateDiff")} gray>
                  同条件 · 较上日　
                  <span className="up">新进 {prev.added.length}</span>　
                  <span className="down">移出 {prev.removed.length}</span>
                </Link>
              )
            )}
          </div>
          <div className="row gap12 wrap">
            {w.canUse("explain") && (
              <button
                className="btn small tinted"
                onClick={() => w.open("explain")}
              >
                <Sparkles size={15} />
                解读结果
              </button>
            )}
            <Seg
              idx={w.view}
              set={w.setView}
              labels={[
                <>
                  <Table2 size={15} />
                  表格
                </>,
                <>
                  <ChartSpline size={15} />
                  多股走势
                </>,
                <>
                  <ChartPie size={15} />
                  行业分布
                </>,
              ]}
            />
          </div>
        </div>
        {boards && (
          <div className="boardSummary row wrap gap16">
            <button className="link" onClick={() => w.open("boards")}>
              <b>同池对照</b>
            </button>
            {boards.groups.map((g, i) => (
              <button
                key={g.label}
                className="link"
                onClick={() => w.open("boards", undefined, i)}
              >
                {g.label} <b>{g.rows.length}</b> <ArrowUpRight size={13} />
              </button>
            ))}
            <span className="muted">在各自原榜截取名额后应用当前条件</span>
            <Link onClick={() => w.open("boards", "after")}>入选后表现</Link>
            <button
              className="link push"
              onClick={() => w.apply({ ...q, union: !q.union })}
            >
              查看{q.union ? "交集" : "并集"} ·{" "}
              {q.union
                ? boards.both
                : boards.both + boards.trendOnly + boards.momentumOnly}{" "}
              只
            </button>
          </div>
        )}
        {!all ? (
          <Empty>
            <h3>当前条件没有匹配公司</h3>
            <div className="mt8">可逐条修改阈值，或直接查看策略当天名单。</div>
            <button
              className="btn tinted mt16"
              onClick={() => {
                w.setMode(1);
                useMethod(w, "trend", true);
              }}
            >
              查看四因子趋势榜
            </button>
          </Empty>
        ) : w.view === 0 ? (
          <>
            <div className="tablebox">
              <table className="results">
                <thead>
                  <tr>
                    <th className="left">
                      <input
                        type="checkbox"
                        aria-label="选择本页"
                        checked={
                          !!table.length &&
                          table.every((s) => w.chosen.includes(s.code))
                        }
                        onChange={(e) =>
                          w.setChosen(
                            e.target.checked ? table.map((s) => s.code) : [],
                          )
                        }
                      />
                    </th>
                    <th>
                      <button onClick={() => w.setSort("original")}>
                        原序
                      </button>
                    </th>
                    <th className="left">股票 / 代码</th>
                    <th className="left">行业</th>
                    <th>{header("收盘价", "close")}</th>
                    <th>{header("今日涨跌", "r1")}</th>
                    <th className="center">20 日走势</th>
                    {metrics.map((k) => (
                      <th key={k}>{fields[k][1]}</th>
                    ))}
                    {hasFinance ? (
                      <>
                        <th>{header("市盈率", "pe")}</th>
                        <th>
                          {quality && !w.demo ? "年报经营现金流" : "市净率"}
                        </th>
                      </>
                    ) : (
                      <>
                        <th>行业跑赢</th>
                        <th>{income ? "同业营收" : "昨日涨幅排名"}</th>
                      </>
                    )}
                    {hasEvent ? (
                      <th>事件进展</th>
                    ) : (
                      <th>{header("量 / 前 5 日中位", "volRatio")}</th>
                    )}
                    <th>
                      {header(
                        q.weights
                          ? "个人趋势"
                          : q.local
                            ? "行业趋势"
                            : "全池趋势",
                        "trend",
                      )}
                    </th>
                    <th>{header("动量排名", "momentum")}</th>
                    <th>入选理由</th>
                  </tr>
                </thead>
                <tbody>
                  {table.map((s) => (
                    <tr
                      key={s.code}
                      className={w.chosen.includes(s.code) ? "selected" : ""}
                    >
                      <td className="left">
                        <input
                          type="checkbox"
                          aria-label={"勾选" + s.name}
                          checked={w.chosen.includes(s.code)}
                          onChange={() => toggle(s)}
                        />
                      </td>
                      <td className="hint">{result.ord.get(s.code)}</td>
                      <td className="left">
                        <SmallName w={w} s={s} />
                      </td>
                      <td className="left">
                        {sec(d, s)?.name || "—"}
                        {q.rules.some((r) => r.key === "board") && (
                          <div className="hint f12">{s.board}</div>
                        )}
                      </td>
                      <td className="medium">{fmt(s.close)}</td>
                      <td>
                        <Change x={s.r1} />
                      </td>
                      <td>
                        <Spark
                          small
                          values={(bars[s.code] || [])
                            .slice(-21)
                            .map((b) => b.close)}
                          v={s.r20}
                        />
                      </td>
                      {metrics.map((k) => {
                        const v = s[k];
                        return (
                          <td key={k} className="num">
                            {k.startsWith("amp")
                              ? v == null
                                ? "—"
                                : fmt(v) + "%"
                              : signed(
                                  v,
                                  2,
                                  k.startsWith("excess") ? " pp" : "%",
                                )}
                          </td>
                        );
                      })}
                      {hasFinance ? (
                        <>
                          <td>
                            {s.pe != null && s.pe <= 0 ? "亏损" : fmt(s.pe)}
                          </td>
                          <td>
                            {quality && !w.demo
                              ? s.annualCash != null
                                ? fmt(s.annualCash) + " 亿"
                                : "—"
                              : fmt(s.pb)}
                          </td>
                        </>
                      ) : (
                        <>
                          <td>{s.wins ?? "—"} / 5</td>
                          <td>
                            {income
                              ? s.revenueRank == null
                                ? "—"
                                : "前 " + fmt(s.revenueRank, 1) + "%"
                              : s.leader != null
                                ? "前 " + fmt(s.leader, 1) + "%"
                                : "—"}
                          </td>
                        </>
                      )}
                      <td>
                        {hasEvent ? (
                          s.event || "—"
                        ) : (
                          <div
                            className="row gap6"
                            style={{ justifyContent: "flex-end" }}
                          >
                            <span className="scoreline">
                              <i
                                style={{
                                  width: Math.min(100, s.volRatio || 0) + "%",
                                }}
                              />
                            </span>
                            {s.volRatio == null
                              ? "—"
                              : fmt(s.volRatio, 0) + "%"}
                          </div>
                        )}
                      </td>
                      {(["trend", "momentum"] as const).map((m) => (
                        <td
                          key={m}
                          className={
                            methodHit(s, m, q, w.demo) ? "blue bold" : ""
                          }
                        >
                          {rank(s, q, m) ?? "—"}
                        </td>
                      ))}
                      <td>
                        <Link onClick={() => w.open("proof", s.code)}>
                          依据
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {all > size && (
              <div className="toolbar">
                <button
                  className="btn small"
                  disabled={!page}
                  onClick={() => setPage(page - 1)}
                >
                  上一页
                </button>
                <span>
                  {page + 1} / {Math.ceil(all / size)}
                </span>
                <button
                  className="btn small"
                  disabled={(page + 1) * size >= all}
                  onClick={() => setPage(page + 1)}
                >
                  下一页
                </button>
              </div>
            )}
          </>
        ) : w.view === 1 ? (
          <div className="pad">
            <div className="split mb16 wrap">
              <b>
                {chartPick ? "已勾选" : "当前排序前四只"} · {plot.length} 家 ·
                近 20 日累计涨跌
              </b>
              <Seg
                labels={["当前排序前四只", "已勾选"]}
                idx={chartPick}
                set={chartSet}
              />
            </div>
            <Paths w={w} rows={plot} />
          </div>
        ) : (
          <div className="pad">
            <h3 className="mb16">全部 {all} 只 · 行业分布</h3>
            {[...qty.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([name, v]) => (
                <div className="row gap16 mb16" key={name}>
                  <div style={{ width: 110 }}>{name}</div>
                  <div className="grow accentline">
                    <div style={{ width: (v / all) * 100 + "%" }} />
                  </div>
                  <b>
                    {v} 只 · {fmt((v / all) * 100, 1)}%
                  </b>
                </div>
              ))}
          </div>
        )}
        <div className="split tray wrap">
          <div className="row gap12 wrap">
            <b className="blue">已选 {picked.length} 只</b>
            {picked.slice(0, 4).map((s) => (
              <button className="chip" key={s.code} onClick={() => toggle(s)}>
                {s.name}
                <X size={13} />
              </button>
            ))}
            <button className="link gray" onClick={() => w.setChosen([])}>
              清空
            </button>
          </div>
          <div className="row">
            <button
              className="btn"
              disabled={!picked.length}
              onClick={() => w.open("fixed")}
            >
              <Bookmark size={16} />
              保存名单
            </button>
            <button className="btn primary" onClick={() => w.compare(picked)}>
              <GitCompareArrows size={16} />
              多股对比
            </button>
          </div>
        </div>
      </div>
      <p className="note">
        原序按当前研究的默认顺序保留。趋势分衡量相对强度，动量按 20
        日收益排序。点击列头重新排序，点击原序恢复。
      </p>
    </main>
  );
}
