import { useEffect, useState } from "react";
import { Sparkles, ArrowRight, ChevronRight, LoaderCircle } from "lucide-react";
import { assess } from "./assessment";
import { prefs, route } from "./preferences";
import { Modal, Props, Work } from "./common";
import {
  boardComparison,
  BoardMethod,
  Clause,
  Key,
  Query,
  fields,
  fmt,
  fresh,
  isBoard,
  methodLabel,
  namedCompanies,
  rank,
  ruleGroups,
  ruleLabel,
  results,
  sec,
  signed,
  stageList,
  summary,
  editQuery,
  queryContext,
  queryDiff,
  isFollowup,
  difference,
  transfers,
  retainedReason,
} from "./research";

type Plan = {
  action: "screen" | "edit" | "stock" | "compare" | "explain" | "clarify";
  scope: string;
  companies: string[];
  groups: [string, string, number | string][][];
  ranks: Partial<Record<BoardMethod, number>>;
  join: "intersection" | "union" | null;
  remove: string[];
  rerank: boolean | null;
  unresolved: string[];
};
const enums: Partial<Record<Key, string[]>> = {
  board: ["主板", "创业板", "科创板"],
  st: ["是", "否"],
  positive: ["是", "否"],
  stage: stageList,
  event: ["全部", "中标", "签约", "交付", "收入确认"],
};
function catalog(w: Work) {
  return Object.fromEntries(
    Object.entries(fields)
      .filter(
        ([key]) =>
          (key !== "event" || w.demo) &&
          (w.demo || w.d.finance || !["positive", "income"].includes(key)),
      )
      .map(([key, v]) => [key, v[1] + v[2]]),
  );
}

// 模型只生成候选条件；计算、三态判定与名次均复用研究引擎。
function buildPlan(w: Work, plan: Plan, text: string) {
  const usable = catalog(w);
  const edit = plan.action === "edit";
  if (edit && (!prefs.research.follow || w.page !== "screen"))
    throw Error("请在智能选股开启连续追问，或重新输入完整条件。");
  let q: Query = edit
    ? { ...w.q, text }
    : { ...fresh(w.demo), rules: [], text };
  const groups: Clause[][] = [];
  const pending = [...plan.unresolved];
  const companies = namedCompanies(text, w.d.stocks);
  const groupNames = w.d.sectors;
  let scope = groupNames.find((s) => s.id === q.industry)?.name ?? "沪深 A 股";
  if (plan.scope === "all") {
    q.industry = "";
    q.local = false;
    q.subset = null;
    scope = "沪深 A 股";
  }
  if (w.page === "screen" && w.q.subset && plan.scope === "market") {
    q.subset = w.q.subset;
    q.subsetSource = w.q.subsetSource;
    scope = "固定范围 · " + q.subset.length + " 只";
  } else if (plan.scope === "selected" || plan.scope === "current") {
    const selected = plan.scope === "selected";
    q.subset = (selected ? w.picked : w.ordered).map((x) => x.code);
    q.subsetSource = selected ? "picked" : "result";
    if (!q.subset.length) throw Error("所选范围为空，请先勾选公司。");
    scope = (selected ? "勾选" : "当前结果") + " · " + q.subset.length + " 只";
  } else if (plan.scope !== "market" && plan.scope !== "all") {
    const peers = plan.scope === "peers";
    if (peers && plan.companies.length > companies.length)
      throw Error("未找到问句中的公司，无法确认同行范围。");
    const sector = peers
      ? sec(w.d, companies[0] ?? w.stock)
      : groupNames.find(
          (s) =>
            s.name === plan.scope ||
            s.full === plan.scope ||
            s.id === plan.scope,
        );
    if (!sector)
      throw Error("无法确认行业范围 " + plan.scope + "，请明确指定行业。");
    scope =
      sector.name +
      (peers ? " · " + (companies[0] ?? w.stock).name + "的同行" : "");
    q.industry = sector.id;
    if (!edit) q.local = prefs.rules.scope === "行业内重排";
  }
  if (plan.rerank && !q.industry) throw Error("行业内重排需要先说明目标行业。");
  q.local = plan.rerank ?? q.local;
  for (const g of plan.groups) {
    const rules: Clause[] = [];
    for (const [candidate, comparison, v] of g) {
      if (
        (candidate === "trend" || candidate === "momentum") &&
        plan.ranks[candidate] != null
      )
        continue;
      const key = (candidate === "excess20" ? "excess" : candidate) as Key;
      const op = (
        comparison === ">=" ? "≥" : comparison === "<=" ? "≤" : comparison
      ) as Clause["op"];
      const allowed = enums[key];
      const value =
        key === "stage"
          ? String(v).replace(/阶段$/, "")
          : allowed
            ? v
            : String(v).trim()
              ? Number(v)
              : NaN;
      const valid =
        Object.hasOwn(usable, key) &&
        (allowed
          ? op === "=" && allowed.includes(String(value))
          : typeof value === "number" && Number.isFinite(value)) &&
        (!["leader", "income", "pull"].includes(key) || op === "≤");
      if (!valid)
        throw Error(
          "未能确认条件「" +
            candidate +
            " " +
            op +
            " " +
            v +
            "」，请调整问法或使用条件选股。",
        );
      rules.push({ key, op, value });
    }
    if (rules.length) groups.push(rules);
  }
  q = editQuery(q, plan, groups);
  if (edit && !queryDiff(w.q, q))
    throw Error(
      pending.join("、") || "没有识别到需要修改的项目，原研究保持不变。",
    );
  if (!q.rules.length && !q.methods.length && !q.industry)
    throw Error(pending.join("、") || "未识别可执行的条件，请补充选股标准。");
  return { q, scope, pending };
}

async function request<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch("/api/assistant/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "未能处理这次问题，请缩短问句后再试。",
    );
  return data;
}
function stockFacts(w: Work) {
  const view = assess(w, w.report);
  const s = w.stock,
    peer = sec(w.d, s),
    market = w.d.breadth.at(-1)?.median;
  const day =
    s.r1 == null || peer?.median == null
      ? "缺少当日可比较的同行行情。"
      : `相对同行中位数的差值为 ${signed(s.r1 - peer.median, 2, " 个百分点")}。`;
  const price =
    s.ma5 && s.ma20
      ? `收盘相对 MA5 为 ${signed((s.close / s.ma5 - 1) * 100)}，相对 MA20 为 ${signed((s.close / s.ma20 - 1) * 100)}。`
      : "";
  const volume =
    s.volRatio == null
      ? ""
      : `成交量为前 5 日中位数的 ${fmt(s.volRatio, 1)}%。`;
  return [
    `${w.d.date} · ${w.d.source} · ${s.name} · ${peer?.name ?? "未分类"}`,
    ...(!w.demo
      ? [view.title + "。" + view.why, view.financial + view.next]
      : []),
    `${s.name} 当日涨跌 ${signed(s.r1)}，同行中位数 ${signed(peer?.median)}，沪深市场中位数 ${signed(market)}。${day}`,
    `走势阶段为“${s.stage}”。20 日收益 ${signed(s.r20)}，同期行业超额 ${signed(s.excess, 2, " 个百分点")}。`,
    `${price}${volume}收盘 ${fmt(s.close)} 元，MA5 为 ${fmt(s.ma5)} 元，MA20 为 ${fmt(s.ma20)} 元。`,
    `四因子趋势排名 ${s.trend ?? "—"}，纯动量排名 ${s.momentum ?? "—"}。趋势榜同时衡量行业强度、行业超额、距高点位置和成交额活跃度，动量榜只按 20 日收益排序。`,
  ];
}
function evidence(w: Work) {
  if (w.page === "stock") return stockFacts(w);
  const rows = w.ordered;
  const facts = [
    w.d.date + " · " + w.d.source + " · 当前研究结果 " + rows.length + " 只",
    "条件为 " +
      summary(w.q) +
      (w.q.subset ? "，固定范围 " + w.q.subset.length + " 只" : "") +
      "，比较域为 " +
      (w.d.sectors.find((s) => s.id === w.q.industry)?.name || "沪深 A 股") +
      (w.q.local ? "行业重排" : "保留全池名次") +
      "。",
  ];
  if (w.q.methods.length) {
    const base = results(w.d, { ...w.q, methods: [] }).rows;
    facts.push(
      `仅用普通条件时有 ${base.length} 只，叠加策略后保留 ${rows.length} 只。` +
        (w.q.methods.some(isBoard)
          ? "先在原池截榜，再检查普通条件，不递补名额。"
          : ""),
    );
  } else if (w.q.rules.length) {
    const counts = ruleGroups(w.q)
      .map((g, i, groups) => {
        const without = results(w.d, {
          ...w.q,
          rules: groups.filter((_, n) => n !== i).flat(),
        }).rows.length;
        return {
          label: g.map(ruleLabel).join(" 或 "),
          extra: without - rows.length,
        };
      })
      .sort((a, b) => b.extra - a.extra);
    const main = counts[0];
    facts.push(
      `当前命中 ${rows.length} 只。` +
        (main.extra
          ? `保持其余条件不变，单独去掉“${main.label}”可增加 ${main.extra} 只，是放宽单组条件时增幅最大的一项。`
          : "单独去掉任意一组条件都不会扩大名单。"),
    );
  }
  const bothBoards =
    w.q.methods.includes("trend") && w.q.methods.includes("momentum");
  if (!bothBoards) {
    for (const m of w.q.methods) {
      const n = results(w.d, { ...w.q, methods: [m] }).rows.length;
      facts.push(
        "保留普通条件并单独应用" +
          methodLabel(w.q, m) +
          "，匹配 " +
          n +
          " 只。",
      );
    }
  }
  if (bothBoards) {
    const x = boardComparison(w.d, w.q);
    facts.push(
      "趋势榜合计 " +
        x.trend +
        " 只，动量榜合计 " +
        x.momentum +
        " 只。两榜均入选 " +
        x.both +
        " 只，只有趋势榜入选 " +
        x.trendOnly +
        " 只，只有动量榜入选 " +
        x.momentumOnly +
        " 只。趋势综合行业强度、行业超额、距高点位置和成交额活跃度，动量只看 20 日涨幅。",
    );
    const populated = x.groups.filter((g) => g.rows.length);
    if (populated.length > 1) {
      const order = (key: "r20" | "excess" | "activity", unit: string) =>
        populated
          .filter((g) => g[key] != null)
          .sort((a, b) => b[key]! - a[key]!)
          .map(
            (g) =>
              g.label +
              " " +
              (key === "activity"
                ? fmt(g[key]) + unit
                : signed(g[key], 2, unit)),
          )
          .join("、") || "资料不足";
      facts.push(
        `按各组中位数从高到低排列。\n20 日收益　${order("r20", "%")}。\n同期行业超额　${order("excess", " pp")}。\n成交额活跃度　${order("activity", " 倍")}。`,
      );
    }
  }
  if (w.previous) {
    const before = results(w.previous, w.q).rows;
    const prior = new Map(before.map((s) => [s.code, s]));
    const diff = difference(before, rows),
      changes = transfers(prior, diff.kept, w.q);
    const example = changes[0];
    facts.push(
      `同条件与 ${w.previous.date} 比较，新进 ${diff.added.length} 只，移出 ${diff.removed.length} 只，留存 ${diff.kept.length} 只。` +
        (example
          ? `其中 ${changes.length} 只入选理由变化，例如 ${example.name} ${retainedReason(prior.get(example.code)!, example, w.q)}`
          : ""),
    );
  }
  if (rows.length) {
    const dist = new Map<string, number>();
    for (const s of rows) {
      const name = sec(w.d, s)?.name || "未分类";
      dist.set(name, 1 + (dist.get(name) ?? 0));
    }
    facts.push(
      "名单共 " +
        dist.size +
        " 个行业或分类，数量靠前的类别为 " +
        [...dist]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, n]) => k + " " + n + " 只")
          .join("、"),
    );
    for (const s of rows.slice(0, Math.min(3, 14 - facts.length)))
      facts.push(
        "当前表序样例 " +
          s.name +
          " 近 20 日收益 " +
          signed(s.r20) +
          "，相对同行 " +
          signed(s.excess, 2, " pp") +
          "，趋势名次 " +
          (rank(s, w.q, "trend") ?? "未知") +
          "，动量名次 " +
          (rank(s, w.q, "momentum") ?? "未知") +
          "，阶段 " +
          s.stage,
      );
  }
  return facts;
}

function Proposal({ w, plan, text }: Props & { plan: Plan; text: string }) {
  const companies = namedCompanies(text, w.d.stocks);
  if (plan.action === "clarify")
    return (
      <p className="paper">
        {plan.unresolved.join("、") || "请明确要比较的标的、周期或筛选条件。"}
      </p>
    );
  if (plan.action === "explain" && !companies.length)
    return (
      <button className="btn primary" onClick={() => w.open("explain", text)}>
        用当前结果解读问题
      </button>
    );
  if (
    plan.action === "stock" ||
    plan.action === "compare" ||
    plan.action === "explain"
  ) {
    const rows = companies.length
      ? companies
      : plan.action === "stock" && !plan.companies.length
        ? [w.stock]
        : w.picked;
    if (!rows.length || plan.companies.length > companies.length)
      return <p>请核对问句中的公司名称或代码。未匹配的公司不会自动替换。</p>;
    return (
      <div className="col gap12">
        {rows.map((s) => (
          <button
            key={s.code}
            className="choice"
            onClick={() => w.study(s.code, text)}
          >
            <b className="grow">
              {s.name} · {s.code}
            </b>
            {signed(s.r1)}
            <ChevronRight size={15} />
          </button>
        ))}
        {rows.length > 1 && (
          <button className="btn primary" onClick={() => w.compare(rows)}>
            同屏对比
          </button>
        )}
      </div>
    );
  }
  let data;
  try {
    data = buildPlan(w, plan, text);
  } catch (e) {
    return <p className="parseNotice">{(e as Error).message}</p>;
  }
  const { q, scope, pending } = data;
  const matched = results(w.d, q);
  return (
    <>
      <div className="split wrap">
        <b>
          {scope} · {q.local ? "行业重排" : "保留全池排名"}
        </b>
        <span className="muted f13">{w.d.date}</span>
      </div>
      {plan.action === "edit" && (
        <div className="insight mt12">
          {queryDiff(w.q, q)}，其他条件保留　
          <b>
            {w.ordered.length} → {matched.rows.length} 只
          </b>
        </div>
      )}
      <div className="planText mt12">{summary(q)}</div>
      {pending.length > 0 && (
        <div className="parseNotice">未纳入的条件　{pending.join("、")}</div>
      )}
      <div className="paper mt16">
        <p>
          <b>
            引擎预览　<span className="blue">{matched.rows.length} 只匹配</span>
          </b>
        </p>
        <p className="mt8 f13">
          {matched.rows
            .slice(0, 5)
            .map((s) => s.name)
            .join("、") || "暂无命中，可应用后逐项放宽条件。"}
        </p>
      </div>
      <div className="modalactions">
        <button className="btn" onClick={w.close}>
          返回调整问句
        </button>
        <button
          className="btn primary"
          onClick={() => {
            w.remember();
            w.execute(q);
            w.setView(0);
          }}
        >
          {pending.length ? "仅应用已识别条件" : "应用到选股并编辑"}{" "}
          <ArrowRight size={16} />
        </button>
      </div>
    </>
  );
}

export function AssistantPanel({ w }: Props) {
  const planning = w.panel.kind === "intent";
  const task = planning
    ? "interpret"
    : w.page === "stock"
      ? "stock"
      : "explain";
  const provider = route(w.dates.config.ai, task);
  const [used, setUsed] = useState("");
  const [plan, setPlan] = useState<Plan>();
  type Reading = {
    readings: { ref: number; focus: string }[];
    next_step: string;
  };
  const [answer, setAnswer] = useState<Reading>();
  const [issue, setIssue] = useState("");
  const [follow, setFollow] = useState("");
  const question =
    w.panel.id ||
    (w.page === "stock"
      ? w.stockQuestion ||
        "结合选股依据、同行量价和财报，哪些证据支持当前判断，哪些相反？"
      : "说明名单的主要差异、筛选约束与下一步可验证的比较。");
  const [facts] = useState(() => (planning ? [] : evidence(w)));
  useEffect(() => {
    let alive = true;
    async function ask() {
      try {
        if (planning) {
          if (
            w.page === "screen" &&
            !prefs.research.follow &&
            isFollowup(question)
          )
            throw Error(
              "已关闭连续追问。请给出完整条件，或在研究偏好中开启继承。",
            );
          const out = await request<Plan & { model: string }>("plan", {
            text: question.replace(
              /(\d+\s*(?:个?交易日|日|天)|今日|今天)收益率?/g,
              "$1涨幅",
            ),
            context:
              w.page === "screen"
                ? queryContext(w.q, question)
                : {
                    scope: "全部范围",
                    defaults: queryContext(w.q, question).defaults,
                  },
            fields: catalog(w),
          });
          if (alive) {
            setUsed(out.model);
            setPlan(out);
          }
        } else {
          const out = await request<Reading & { model: string }>("explain", {
            task,
            question,
            facts,
          });
          if (alive) {
            setUsed(out.model);
            setAnswer(out);
          }
        }
      } catch (e) {
        if (alive) setIssue((e as Error).message);
      }
    }
    ask();
    return () => {
      alive = false;
    };
  }, []);
  return (
    <Modal
      close={w.close}
      title={planning ? "理解研究意图" : "解读研究结果"}
      wide={planning}
      drawer={!planning}
    >
      <div className="row gap10 muted f13 mb16">
        <span className="tag blue">
          <Sparkles size={13} /> {provider.vendor ? "云端模型" : "本机模型"}
        </span>
        {used || provider.name}
      </div>
      <div className="f15 mb16 bold">{question}</div>
      {issue ? (
        <p className="parseNotice">{issue}</p>
      ) : plan ? (
        <Proposal w={w} plan={plan} text={question} />
      ) : answer ? (
        <div className="col gap12">
          {answer.readings
            .slice(0, prefs.research.detail === "简明" ? 1 : undefined)
            .map((step, i) => (
              <div className="modelText" key={i}>
                <div className="evidenceLine">
                  <button
                    className="link"
                    onClick={() =>
                      document
                        .getElementById("evidence-" + step.ref)
                        ?.scrollIntoView({ block: "center" })
                    }
                  >
                    [{step.ref}]
                  </button>{" "}
                  <b>{step.focus}</b>
                </div>
                <div className="mt8">{facts[step.ref - 1]}</div>
              </div>
            ))}
          {answer.next_step && (
            <div className="mt8">
              <b>下一步比较　</b>
              {answer.next_step}
            </div>
          )}
        </div>
      ) : (
        <div role="status" className="row paper muted">
          <LoaderCircle className="spin" size={18} />
          {planning ? "正在生成可编辑的条件…" : "正在根据下方证据组织解释…"}
        </div>
      )}
      {!planning && answer && (
        <form
          className="mt16 row gap6"
          onSubmit={(e) => {
            e.preventDefault();
            if (follow.trim())
              w.open(
                namedCompanies(follow, w.d.stocks).some(
                  (s) => s.code !== w.stock.code,
                )
                  ? "intent"
                  : "explain",
                follow.trim(),
              );
          }}
        >
          <input
            aria-label="追问当前证据"
            className="grow evidenceInput"
            value={follow}
            onChange={(e) => setFollow(e.target.value)}
            placeholder={
              w.page === "stock"
                ? "追问财报、走势或反向证据"
                : "追问两榜差异或跨日变化"
            }
          />
          <button className="btn primary small" disabled={!follow.trim()}>
            追问
          </button>
          {w.page === "screen" && w.canUse("interpret") && (
            <button
              type="button"
              className="btn tinted small"
              disabled={!follow.trim()}
              onClick={() => w.open("intent", follow.trim())}
            >
              改条件
            </button>
          )}
        </form>
      )}
      {facts.length > 0 && (
        <>
          <div className="rule" />
          <div className="split">
            <h3>计算依据</h3>
            {w.page === "screen" &&
              w.q.methods.includes("trend") &&
              w.q.methods.includes("momentum") && (
                <button className="link" onClick={() => w.open("boards")}>
                  核对各组成员 <ChevronRight size={14} />
                </button>
              )}
          </div>
          {facts.map((v, i) => (
            <div className="factRow" key={i} id={"evidence-" + (i + 1)}>
              <b>[{i + 1}]</b>
              <span>{v}</span>
            </div>
          ))}
        </>
      )}
      <div className="note mt16">
        {planning
          ? "请核对范围、单位和条件关系。模型不会自行更改原研究。"
          : "模型选取证据、组织问题并建议下一步比较。每项结论均直接引用研究引擎的计算结果。"}
      </div>
    </Modal>
  );
}
