import { prefs } from "./preferences.ts";
export type Num = number | null;
export type Bar = {
  date: string;
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number;
  amount: number;
  ma5: Num;
  ma10: Num;
  ma20: Num;
};
export type Security = {
  code: string;
  name: string;
  upDays?: number;
  downDays?: number;
  factor?: number;
  sector: string | null;
  board: string;
  r30: Num;
  amp5: Num;
  amp10: Num;
  amp20: Num;
  amp30: Num;
  excess5: Num;
  excess10: Num;
  excess30: Num;
  close: number;
  r1: Num;
  r3: Num;
  r5: Num;
  r10: Num;
  r20: Num;
  st: boolean;
  score: Num;
  localScore: Num;
  trend: Num;
  momentum: Num;
  localTrend: Num;
  localMomentum: Num;
  localR20: Num;
  sectorScore: Num;
  parts?: number[];
  localParts?: number[];
  personalRank?: number;
  personalScore?: number;
  filing?: string;
  activity: Num;
  highRatio: Num;
  excess: Num;
  volRatio: Num;
  ordered: boolean | null;
  wins: Num;
  leader: Num;
  leaderCount: Num;
  leaderRank: Num;
  stage: string;
  ma5: Num;
  ma10: Num;
  ma20: Num;
  ma20past: Num;
  high20: Num;
  low20: Num;
  pe: Num;
  pb: Num;
  amount: number;
  volume: number;
  panic: boolean;
  event?: string;
  revenueRank?: Num;
  revenue?: Num;
  revenueCount?: Num;
  cashRatio?: Num;
  annualCash?: Num;
  profitGrowth?: Num;
  positive?: boolean | null;
};
export type Sector = {
  id: string;
  name: string;
  full: string;
  rank: Num;
  score: Num;
  median: number;
  spread: number;
  without: Num;
  up: number;
  count: number;
  size: number;
  prevUp: number;
  prevCount: number;
  prevRank: Num;
  prevSpread: Num;
  gaps: Num[];
  wins: Num;
  money: number;
  activity: Num;
};
export type Day = {
  finance?: {
    period: string;
    previous: string;
    years: number[];
    coverage: number;
  } | null;
  source: string;
  date: string;
  previous: string;
  classification: string;
  stocks: Security[];
  sectors: Sector[];
  indices: {
    name: string;
    value: number;
    change: number;
    path: number[];
    code: string;
  }[];
  breadth: {
    date: string;
    up: number;
    down: number;
    count: number;
    median: number;
  }[];
};
export const simulated = (d: Day) => d.source === "示例";
export const fmt = (x: Num | undefined, n = prefs.display.digits) =>
  x == null ? "—" : x.toFixed(n);
export const signed = (
  x: Num | undefined,
  n = prefs.display.digits,
  suffix = "%",
) => (x == null ? "—" : (x > 0 ? "+" : "") + fmt(x, n) + suffix);
export const tone = (v: Num) =>
  v == null || v === 0 ? "muted" : v > 0 ? "up" : "down";
export const codeText = (code: string) => code.replace(/^(sh|sz)\./, "");
export function sec(d: Day, s: Security) {
  return d.sectors.find((i) => i.id === s.sector);
}
export const firstQ = "最近持续走强的行业里，哪些龙头今天缩量回调？";
export const realQ = "近 5 日持续走强的行业里，哪些股票今天缩量回踩？";
export const methods = {
  trend: "四因子趋势",
  momentum: "纯动量",
  pull: "缩量回踩",
  panic: "恐慌回升",
  event: "直接事件",
  quality: "经营质量",
  value: "估值筛选",
};
export type Method = keyof typeof methods;
export type Key =
  | "board"
  | "r3"
  | "r30"
  | "amp5"
  | "amp10"
  | "amp20"
  | "amp30"
  | "excess5"
  | "excess10"
  | "excess30"
  | "wins"
  | "leader"
  | "income"
  | "pull"
  | "volRatio"
  | "r1"
  | "r5"
  | "r10"
  | "r20"
  | "excess"
  | "pe"
  | "pb"
  | "stage"
  | "event"
  | "positive"
  | "amount"
  | "st";
export type Clause = {
  orGroup?: number;
  key: Key;
  op: "≥" | "≤" | "=" | ">" | "<";
  value: number | string;
};
export type Query = {
  text: string;
  rules: Clause[];
  logic: "and" | "or";
  methods: Method[];
  union: boolean;
  k: number;
  limits?: Record<BoardMethod, number>;
  weights?: number[];
  industry: string;
  local: boolean;
  subset: string[] | null;
  subsetSource?: "picked" | "result";
};
export const fields: Record<
  Key,
  [string, string, string, number | string, Clause["op"]]
> = {
  wins: ["行业", "近 5 日跑赢", "天", 3, "≥"],
  leader: ["行业", "昨日 5 日涨幅 · 同行前", "%", 10, "≤"],
  income: ["财务", "同期营业收入 · 同行前", "%", 10, "≤"],
  pull: ["技术", "缩量回踩 · 量", "%", 70, "≤"],
  volRatio: ["技术", "量 / 前 5 日中位", "%", 70, "≤"],
  stage: ["技术", "走势阶段", "", "上行回调", "="],
  board: ["行情", "上市板块", "", "主板", "="],
  r3: ["行情", "3 日涨幅", "%", 0, ">"],
  r30: ["行情", "30 日涨幅", "%", 10, "≥"],
  amp5: ["行情", "5 日振幅", "%", 5, "<"],
  amp10: ["行情", "10 日振幅", "%", 8, "<"],
  amp20: ["行情", "20 日振幅", "%", 10, "<"],
  amp30: ["行情", "30 日振幅", "%", 12, "<"],
  excess5: ["行业", "5 日行业超额", "pp", 0, ">"],
  excess10: ["行业", "10 日行业超额", "pp", 0, ">"],
  excess30: ["行业", "30 日行业超额", "pp", 0, ">"],
  r1: ["行情", "今日涨跌", "%", 0, ">"],
  r5: ["行情", "5 日涨幅", "%", 5, "≥"],
  r10: ["行情", "10 日涨幅", "%", 5, "≥"],
  r20: ["行情", "20 日涨幅", "%", 10, "≥"],
  excess: ["行业", "20 日行业超额", "pp", 0, ">"],
  amount: ["行情", "成交额", "亿元", 1, "≥"],
  pe: ["财务", "市盈率 TTM", "倍", 30, "≤"],
  pb: ["财务", "市净率", "倍", 3, "≤"],
  positive: ["财务", "连续三年经营现金流为正", "", "是", "="],
  event: ["事件", "直接事件阶段", "", "全部", "="],
  st: ["行情", "风险警示 ST", "", "否", "="],
};
export function clause(
  key: Key,
  value?: number | string,
  op?: Clause["op"],
): Clause {
  return { key, op: op || fields[key][4], value: value ?? fields[key][3] };
}
export const ruleLabel = (r: Clause) =>
  fields[r.key][1] +
  (["leader", "income"].includes(r.key) ? " " : " " + r.op + " ") +
  r.value +
  (fields[r.key][2] === "天" ? " " : "") +
  fields[r.key][2];
export function fresh(demo: boolean): Query {
  return {
    text: demo ? firstQ : realQ,
    rules: demo
      ? [clause("wins"), clause("leader"), clause("pull")]
      : [clause("wins"), clause("pull")],
    logic: "and",
    methods: [],
    union: prefs.rules.join === "并集",
    k: 10,
    limits: { trend: prefs.rules.trend, momentum: prefs.rules.momentum },
    weights: !demo && prefs.rules.factor ? [...prefs.rules.weights] : undefined,
    industry: "",
    local: false,
    subset: null,
  };
}
export const stageList = [
  "结构破坏",
  "反转候选",
  "主升特征",
  "上行回调",
  "弱势反弹",
  "修复观察",
  "启动候选",
  "弱势延续",
  "震荡整理",
  "方向未明",
];
// 个人方案只在引擎原池内对四项既有分位重新加权。基准字段和历史方案分别保留。
const customCache = new WeakMap<Day, Map<string, Security[]>>();
export function studyStocks(d: Day, q: Query) {
  const weights = q.weights;
  if (!weights || simulated(d) || weights.join() === "30,30,20,20")
    return d.stocks;
  const id = (q.local ? q.industry : "market") + ":" + weights.join();
  const cache = customCache.get(d) ?? new Map<string, Security[]>();
  if (!cache.has(id)) {
    const pool: Security[] = [];
    const rows = d.stocks.map((s) => {
      const parts = q.local ? s.localParts : s.parts;
      if (!parts || (q.local && s.sector !== q.industry)) return s;
      const copy = {
        ...s,
        personalScore: parts.reduce(
          (sum, n, i) => sum + n * (weights[i] / 100),
          0,
        ),
      };
      pool.push(copy);
      return copy;
    });
    pool
      .sort((a, b) => b.personalScore! - a.personalScore!)
      .forEach((s, i) => (s.personalRank = i + 1));
    cache.set(id, rows);
    customCache.set(d, cache);
  }
  return cache.get(id)!;
}
export const rank = (s: Security, q: Query, kind: "trend" | "momentum") =>
  kind === "trend" && q.weights && s.personalRank != null
    ? s.personalRank
    : q.local
      ? kind === "trend"
        ? s.localTrend
        : s.localMomentum
      : s[kind];
export const score = (s: Security, q: Query) =>
  q.weights && s.personalScore != null
    ? s.personalScore
    : q.local
      ? (s.localScore ?? s.score)
      : s.score;
type Truth = boolean | null;
function combine(values: Truth[], or: boolean): Truth {
  if (values.length === 0) return true;
  if (values.includes(or)) return or;
  return values.includes(null) ? null : !or;
}
export function underlying(s: Security, r: Clause) {
  switch (r.key) {
    case "pull":
      return s.volRatio;
    case "income":
      return s.revenueRank ?? null;
    case "amount":
      return s.amount / 1e8;
    case "positive":
      return s.positive == null ? null : s.positive ? "是" : "否";
    case "event":
      return s.event ?? null;
    case "st":
      return s.st ? "是" : "否";
    default:
      return s[r.key];
  }
}
export function hit(s: Security, r: Clause, demo: boolean): Truth {
  const v = underlying(s, r);
  if (r.key === "event")
    return demo ? !!v && (r.value === "全部" || r.value === v) : null;
  if (v == null || v === "资料不足") return null;
  if (r.key === "pull") {
    if (s.ordered == null || s.ma10 == null || s.ma20 == null || s.r1 == null)
      return null;
    return (
      s.ordered &&
      s.r1 >= -5 - 1e-8 &&
      s.r1 <= -1 + 1e-8 &&
      Math.abs(s.close / s.ma10 - 1) <= 0.020000001 &&
      s.close >= s.ma20 &&
      Number(v) <= Number(r.value)
    );
  }
  if (r.key === "leader" && s.leaderCount != null && s.leaderRank != null)
    return s.leaderRank <= Math.ceil((s.leaderCount * Number(r.value)) / 100);
  if (r.key === "income" && s.revenueCount != null && s.revenueRank != null)
    return (
      Math.round((s.revenueRank * s.revenueCount) / 100) <=
      Math.ceil((s.revenueCount * Number(r.value)) / 100)
    );
  if (r.key === "pe" && Number(v) <= 0) return null;
  return r.op === "≥"
    ? v >= r.value
    : r.op === "≤"
      ? v <= r.value
      : r.op === ">"
        ? v > r.value
        : r.op === "<"
          ? v < r.value
          : v === r.value;
}
export type BoardMethod = "trend" | "momentum";
export function isBoard(m: Method): m is BoardMethod {
  return m === "trend" || m === "momentum";
}
// 旧保存记录只有 k。新记录始终分别保存两张榜单的截取范围。
export function limit(q: Query, m: BoardMethod) {
  return q.limits?.[m] ?? q.k;
}
export function withLimit(q: Query, m: BoardMethod, n: number): Query {
  const limits = {
    trend: limit(q, "trend"),
    momentum: limit(q, "momentum"),
    [m]: n,
  };
  return { ...q, limits, k: q.methods.length === 1 ? n : q.k };
}
export function methodLabel(q: Query, m: Method) {
  return (
    (m === "trend" && q.weights
      ? "个人趋势 " + q.weights.join("/") + "%"
      : methods[m]) +
    (isBoard(m)
      ? " · " + (q.local ? "行业" : "全市场") + "前 " + limit(q, m)
      : "")
  );
}

// 组内满足任一项，组间须全部满足。旧的“任意满足”相当于只有一个组。
export function ruleGroups(q: Pick<Query, "logic" | "rules">): Clause[][] {
  if (q.logic === "or") return q.rules.length ? [q.rules] : [];
  const grouped = new Map<number, Clause[]>();
  q.rules.forEach((r, i) => {
    const id = r.orGroup ?? -(i + 1);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id)!.push(r);
  });
  return [...grouped.values()];
}
export function flattenGroups(groups: Clause[][]) {
  return groups.flatMap((group, i) =>
    group.map((r) => {
      const { orGroup, ...leaf } = r;
      return group.length > 1 ? { ...leaf, orGroup: i + 1 } : leaf;
    }),
  );
}
const groupLabel = (group: Clause[]) =>
  group.length === 1
    ? ruleLabel(group[0])
    : "（" + group.map(ruleLabel).join(" 或 ") + "）";
function matchesGroup(s: Security, group: Clause[], demo: boolean) {
  return combine(
    group.map((rule) => hit(s, rule, demo)),
    true,
  );
}

export function methodHit(
  s: Security,
  m: Method,
  q: Query,
  demo: boolean,
): Truth {
  if (m === "trend" || m === "momentum") {
    const n = rank(s, q, m);
    return n == null ? null : n <= limit(q, m);
  }
  if (m === "panic") return s.r5 == null || s.volRatio == null ? null : s.panic;
  return hit(
    s,
    clause(
      m === "pull"
        ? "pull"
        : m === "quality"
          ? "positive"
          : m === "value"
            ? "pe"
            : "event",
    ),
    demo,
  );
}
export type Sort =
  | "original"
  | "r1"
  | "r20"
  | "trend"
  | "momentum"
  | "volRatio"
  | "close"
  | "pe";
export function results(d: Day, q: Query) {
  const demo = simulated(d);
  const groups = ruleGroups(q);
  let unknown = 0,
    total = 0;
  const rows: Security[] = [];
  const subset = q.subset ? new Set(q.subset) : null;
  for (const s of studyStocks(d, q)) {
    if (subset && !subset.has(s.code)) continue;
    if (q.local && q.industry !== s.sector) continue;
    total++;
    const result = combine(
      [
        combine(
          groups.map((group) => matchesGroup(s, group, demo)),
          false,
        ),
        combine(
          q.methods.map((m) => methodHit(s, m, q, demo)),
          q.union,
        ),
      ],
      false,
    );
    if (result === null) unknown++;
    if (result) rows.push(s);
  }
  const first = q.methods[0];
  const original = (s: Security) =>
    first === "trend" || first === "momentum"
      ? rank(s, q, first)
      : q.rules.some((c) => c.key === "income")
        ? s.revenueRank
        : q.rules.some((c) => c.key === "leader")
          ? s.leader
          : s.volRatio;
  rows.sort((a, b) => (original(a) ?? 1e9) - (original(b) ?? 1e9));
  const ord = new Map(rows.map((s, i) => [s.code, i + 1]));
  const filtered =
    !q.local && q.industry ? rows.filter((s) => s.sector === q.industry) : rows;
  return { rows: filtered, base: rows.length, ord, unknown, total };
}
export function median(values: Num[]) {
  const data = values
    .filter((n): n is number => n != null)
    .sort((a, b) => a - b);
  const i = Math.floor(data.length / 2);
  return data.length === 0
    ? null
    : data.length % 2
      ? data[i]
      : (data[i - 1] + data[i]) / 2;
}

export function boardComparison(d: Day, q: Query) {
  const base = results(d, { ...q, methods: [] }).rows;
  const trend = base.filter((s) => methodHit(s, "trend", q, simulated(d)));
  const momentum = base.filter((s) =>
    methodHit(s, "momentum", q, simulated(d)),
  );
  const { added, removed, kept } = difference(trend, momentum);
  const groups = [removed, kept, added].map((rows, i) => ({
    label: ["仅趋势", "两榜都有", "仅动量"][i],
    rows: sorted(rows, q, i === 2 ? "momentum" : "trend", true),
    r20: median(rows.map((s) => s.r20)),
    excess: median(rows.map((s) => s.excess)),
    activity: median(rows.map((s) => s.activity)),
  }));
  return {
    groups,
    trend: trend.length,
    momentum: momentum.length,
    both: kept.length,
    trendOnly: removed.length,
    momentumOnly: added.length,
  };
}
export function sorted(list: Security[], q: Query, key: Sort, asc: boolean) {
  if (key === "original") return list;
  const val = (s: Security) =>
    key === "trend" || key === "momentum" ? rank(s, q, key) : s[key];
  return [...list].sort((a, b) => {
    const x = val(a),
      y = val(b);
    return x == null ? 1 : y == null ? -1 : (x - y) * (asc ? 1 : -1);
  });
}
export function explain(s: Security, q: Query, demo: boolean) {
  return [
    ...ruleGroups(q).map((group) => ({
      label: groupLabel(group),
      pass: matchesGroup(s, group, demo),
      value:
        group.length === 1
          ? underlying(s, group[0])
          : group
              .map(
                (r) =>
                  fields[r.key][1] +
                  " " +
                  (underlying(s, r) ?? "—") +
                  fields[r.key][2],
              )
              .filter((v, i, a) => a.indexOf(v) === i)
              .join(" · "),
      unit: group.length === 1 ? fields[group[0].key][2] : "",
    })),
    ...q.methods.map((m) => ({
      label: methodLabel(q, m),
      pass: methodHit(s, m, q, demo),
      value:
        m === "trend" || m === "momentum"
          ? rank(s, q, m)
          : m === "pull"
            ? s.volRatio
            : m === "value"
              ? s.pe
              : m === "event"
                ? (s.event ?? "无")
                : null,
      unit: m === "trend" || m === "momentum" ? " 名" : "",
    })),
  ];
}
// 名称和代码先于上下文。按文本位置取最长匹配，避免简称覆盖全名。
export function namedCompanies(text: string, stocks: Security[]) {
  const value = text.normalize("NFKC").toLowerCase().replace(/\s/g, "");
  const found: { at: number; end: number; s: Security }[] = [];
  for (const s of stocks) {
    const name = s.name.toLowerCase().replace(/\s/g, "");
    const code = codeText(s.code).toLowerCase();
    const at = value.indexOf(name);
    if (name && at >= 0) found.push({ at, end: at + name.length, s });
    const pos = value.indexOf(code);
    if (
      pos >= 0 &&
      !/\d/.test(value[pos - 1] || "") &&
      !/\d/.test(value[pos + code.length] || "")
    ) {
      const market = s.code.slice(0, 2);
      const prefix = value.slice(0, pos).match(/(sh|sz)\.?$/i)?.[1];
      if (!prefix || prefix === market)
        found.push({ at: pos, end: pos + code.length, s });
    }
  }
  const unique = new Set<Security>();
  let end = 0;
  for (const m of found.sort((a, b) => a.at - b.at || b.end - a.end)) {
    if (m.at >= end) {
      unique.add(m.s);
      end = m.end;
    }
  }
  return [...unique];
}

const operators: Record<string, Clause["op"]> = {
  大于: ">",
  高于: ">",
  超过: ">",
  多于: ">",
  ">": ">",
  "≥": "≥",
  ">=": "≥",
  不低于: "≥",
  不小于: "≥",
  至少: "≥",
  大于等于: "≥",
  不少于: "≥",
  小于: "<",
  低于: "<",
  少于: "<",
  "<": "<",
  "≤": "≤",
  "<=": "≤",
  不超过: "≤",
  至多: "≤",
  不高于: "≤",
  不大于: "≤",
  小于等于: "≤",
  等于: "=",
  "=": "=",
};
const opPattern = Object.keys(operators)
  .sort((a, b) => b.length - a.length)
  .join("|");
const metricPattern = new RegExp(
  "(市盈率(?:TTM)?|PE(?:TTM)?|市净率|PB|成交额|量比|成交量比)(" +
    opPattern +
    ")(-?\\d+(?:\\.\\d+)?)(亿元|亿|万元|万|元|倍|%)?",
  "gi",
);
const periodPattern = new RegExp(
  "(?:近|最近|过去)?(\\d+)?(?:个?交易日|日|天)?(涨跌幅|涨幅|涨跌|收益率|收益|振幅|行业超额)(" +
    opPattern +
    ")(-?\\d+(?:\\.\\d+)?)(个百分点|pp|%)?",
  "gi",
);

/** 只消费完整匹配的表达式。未知片段交给用户选择是否略过。 */
export function peerReference(text: string, subject?: Security) {
  const scopeText = subject
    ? text
        .replace(subject.name, "这家公司")
        .replace(subject.code, "这家公司")
        .replace(codeText(subject.code), "这家公司")
    : text;
  const peerScope = scopeText.match(
    /(?:只在|仅在|只看|限定在|在|把|筛选)?(?:这家公司|该公司|当前公司|它)?的?(?:同行|同业)(?:内|中|里|范围内)(?:筛选|选股)?|(?:只看|只在|仅在)(?:这家公司|该公司|当前公司|它)?的?(?:同行|同业)/,
  );
  return { scopeText, peerScope };
}
export type Parsed = { query: Query | null; ignored: string[] };
export function parseQuestion(
  text: string,
  d: Day,
  base: Query,
  checked: string[],
  all: string[],
  subject?: Security,
): Parsed {
  let content = text.normalize("NFKC").replace(/\s+/g, "");
  // “跑赢同行”描述比较基准，只有明确指定同行集合才收窄研究范围。
  const { scopeText, peerScope } = peerReference(content, subject);
  if (
    peerScope &&
    !scopeText.slice(0, peerScope.index).endsWith("跑赢") &&
    !scopeText.slice(0, peerScope.index).endsWith("跑输")
  ) {
    if (!subject?.sector)
      return { query: null, ignored: ["未找到可用的同行范围"] };
    content = scopeText.replace(peerScope[0], "");
  } else if (peerScope)
    return { query: null, ignored: ["请区分跑赢同行与限定同行范围"] };

  const ors: Clause[][] = [];
  // 本地快筛仅接受可明确分隔的“或”组。更复杂的语序交给意图模型预览。
  if (content.includes("或")) {
    const parts = content.split(/[,;、]|并且|而且|且/);
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i].includes("或")) continue;
      const part = parts[i].replace(/^\(([^()]+)\)$/, "$1");
      const options = part
        .split(/或者|或是|或/)
        .map((t) => parseSimple(t, d, fresh(simulated(d)), [], []));
      if (
        options.some(
          (o) =>
            !o.query ||
            o.ignored.length ||
            o.query.industry ||
            o.query.rules.length + o.query.methods.length !== 1,
        )
      )
        return { query: null, ignored: ["请确认分组：" + parts[i]] };
      if (options.every((o) => o.query!.rules.length === 1)) {
        ors.push(options.map((o) => o.query!.rules[0]));
        parts[i] = "";
      } else if (options.every((o) => o.query!.methods.length === 1)) {
        parts[i] = part.replace(/或者|或是|或/g, "和") + "并集";
      } else
        return { query: null, ignored: ["条件和策略的或关系需要明确分组"] };
    }
    content = parts.join(",");
  }
  const parsed = parseSimple(content, d, base, checked, all);
  const query =
    parsed.query ??
    (ors.length || peerScope ? { ...fresh(simulated(d)), rules: [] } : null);
  if (!query) return parsed;
  if (peerScope) {
    query.industry = subject!.sector!;
    query.local = prefs.rules.scope === "行业内重排";
  }
  if (ors.length) {
    query.rules = flattenGroups([...ors, ...ruleGroups(query)]);
    query.logic = "and";
  }
  query.text = text;
  return { query, ignored: parsed.ignored };
}

function parseSimple(
  text: string,
  d: Day,
  base: Query,
  checked: string[],
  all: string[],
) {
  const normalized = text.normalize("NFKC").replace(/\s+/g, "");
  const full = /全部范围|全市场|沪深全部|重新筛选|重新查询/.test(normalized);
  const follow =
    prefs.research.follow &&
    !full &&
    (base.subset !== null || isFollowup(normalized));
  const q: Query = follow
    ? { ...base, methods: [...base.methods], rules: [...base.rules], text }
    : { ...fresh(simulated(d)), text, rules: [] };
  let rest = normalized,
    found = full;
  const ignored: string[] = [];
  const reject = (part: string) => {
    ignored.push(part);
    return " ";
  };
  const add = (key: Key, value?: number | string, op?: Clause["op"]) => {
    if (follow) q.rules = q.rules.filter((r) => r.key !== key);
    q.rules.push(clause(key, value, op));
    found = true;
  };
  if (normalized.includes("并集")) q.union = true;
  if (/交集/.test(normalized)) q.union = false;
  if (/勾选|已选/.test(normalized)) {
    q.subset = checked;
    q.subsetSource = "picked";
  } else if (/其中|这些/.test(normalized) && !q.subset) {
    q.subset = all;
    q.subsetSource = "result";
  }
  if (/全行业/.test(normalized)) {
    q.subset = null;
    found = true;
  }
  rest = rest.replace(
    /全部范围|全市场|沪深全部|重新筛选|重新查询|沪深A股|沪深(?=主板)|全行业/g,
    " ",
  );
  const sector =
    d.sectors
      .filter((s) => s.name && (rest.includes(s.name) || rest.includes(s.full)))
      .sort((a, b) => b.name.length - a.name.length)[0] ??
    (rest.includes("电子")
      ? d.sectors.find((s) => s.name.includes("电子"))
      : undefined);
  if (sector) {
    q.industry = sector.id;
    if (!follow) q.local = prefs.rules.scope === "行业内重排";
    found = true;
    rest = rest.replace(
      rest.includes(sector.full)
        ? sector.full
        : rest.includes(sector.name)
          ? sector.name
          : "电子",
      " ",
    );
  }
  if (/重排|重新排名/.test(rest) && q.industry) {
    q.local = true;
    found = true;
    rest = rest.replace(/重排|重新排名/g, " ");
  }
  rest = rest.replace(/主板|创业板|科创板/g, (m) => {
    add("board", m);
    return " ";
  });
  rest = rest.replace(
    /非\*?ST|排除\*?ST|剔除\*?ST|去掉\*?ST|不含\*?ST|ST/gi,
    (m) => {
      add("st", m.toUpperCase() === "ST" ? "是" : "否");
      return " ";
    },
  );
  const interval = (
    m: string,
    n: string,
    metric: string,
    op: string,
    num: string,
  ) => {
    const k = Number(
      n || (metric === "行业超额" ? 20 : metric === "振幅" ? 5 : 1),
    );
    const key = (
      metric === "振幅"
        ? "amp" + k
        : metric === "行业超额"
          ? k === 20
            ? "excess"
            : "excess" + k
          : "r" + k
    ) as Key;
    if (!Object.hasOwn(fields, key)) return reject(m);
    add(key, Number(num), operators[op]);
    return " ";
  };
  rest = rest.replace(periodPattern, interval);
  rest = rest.replace(
    /(?:最近|近|过去)?(\d+)?(?:个?交易日|日|天)?(跑赢|跑输)(?:所属)?(?:同行|同业|行业|板块)/g,
    (m, n, dir) => interval(m, n, "行业超额", dir === "跑赢" ? ">" : "<", "0"),
  );
  rest = rest.replace(
    metricPattern,
    (m, label: string, op: string, n: string, unit: string) => {
      const key: Key = /市盈率|PE/i.test(label)
        ? "pe"
        : /市净率|PB/i.test(label)
          ? "pb"
          : label === "成交额"
            ? "amount"
            : "volRatio";
      const scale =
        key === "amount"
          ? /万元?/.test(unit)
            ? 1e-4
            : unit === "元"
              ? 1e-8
              : 1
          : key === "volRatio" && unit !== "%"
            ? 100
            : 1;
      add(key, Number(n) * scale, operators[op]);
      return " ";
    },
  );
  rest = rest.replace(/低估值|估值便宜|便宜|估值筛选/g, () => {
    add("pe");
    return " ";
  });
  rest = rest.replace(
    /(?:最近|近)?(?:(\d+)日)?(?:持续走强|持续领先)|(?:行业)?(?:近)?(?:(\d+)日)?(?:至少)?(\d+)(?:天|日)跑赢市场|行业跑赢(?:市场)?(\d+)天/g,
    (m, n, k, count, win) => {
      if ((n || k) && Number(n || k) !== 5) return reject(m);
      add("wins", Number(win || count || 3));
      return " ";
    },
  );
  rest = rest.replace(
    /(?:经营规模|业务规模|营业收入|营收|价格)?(?:龙头|领先股|领先)(?:前(\d+(?:\.\d+)?)%)?|(?:昨日)?(?:5日)?(?:涨幅)?(?:同行|行业)前(\d+(?:\.\d+)?)%/g,
    (m, n, k) => {
      const income = /经营规模|业务规模|营业收入|营收/.test(m);
      if (income && !simulated(d) && !d.finance) return reject(m);
      q.rules = q.rules.filter((r) => r.key !== "leader" && r.key !== "income");
      add(income ? "income" : "leader", Number(n || k || 10));
      return " ";
    },
  );
  rest = rest.replace(/缩量(?:回调|回踩)|回踩|缩量/g, (m) => {
    add(m === "缩量" ? "volRatio" : "pull");
    return " ";
  });
  rest = rest.replace(
    /(?:量能|量比|成交量|上限)?(?:调至|调到|改到|改成|改为|收紧到?|放宽到?)(\d+(?:\.\d+)?)%/g,
    (_, n) => {
      add(
        q.rules.some((r) => r.key === "pull") ? "pull" : "volRatio",
        Number(n),
      );
      return " ";
    },
  );
  rest = rest.replace(
    /(四因子趋势榜?|四因子|趋势榜|趋势(?=前)|纯动量榜?|动量榜|动量(?=前)|恐慌回升)(?:前(\d+|十|五|三)(?:名|只)?)?/g,
    (m, name, n) => {
      const k = n
        ? Number(({ 十: 10, 五: 5, 三: 3 } as Record<string, number>)[n] || n)
        : undefined;
      if (k !== undefined && k <= 0) return reject(m);
      const method = name.includes("动量")
        ? "momentum"
        : name === "恐慌回升"
          ? "panic"
          : "trend";
      q.methods.push(method);
      if (k && isBoard(method)) Object.assign(q, withLimit(q, method, k));
      found = true;
      return " ";
    },
  );
  rest = rest.replace(
    /(?:连续(?:3|三)(?:个完整年度|年))?(?:经营)?现金流(?:为正)?|经营质量|直接事件|事件|签约|中标|交付|收入确认/g,
    (m) => {
      if (!simulated(d) && (!d.finance || !/现金流|经营质量/.test(m)))
        return reject(m);
      if (/现金流|经营质量/.test(m)) add("positive");
      else add("event", m.includes("事件") ? "全部" : m);
      return " ";
    },
  );
  for (const stage of stageList) {
    if (rest.includes(stage)) {
      add("stage", stage);
      rest = rest.replace(stage, " ");
    }
  }
  q.methods = [...new Set(q.methods)];
  const left = rest
    .replace(
      /在此基础上|重新查找|帮我|筛选出?|继续筛|再筛|查询|找出|找一下|哪些|公司|股票|只看|其中|这些|已选|勾选|最近|今天|今日|行业里|行业内|行业中|行业|名单|的|里面|中|同时|并且|以及|或者|取交集|取并集|并集|交集|再加|再看|再|和|与|且|或|按|在|里|有|是|换成|换到|对比|有何不同|[，。、,;；？?！!：:\s+]/g,
      " ",
    )
    .split(/\s+/)
    .filter(Boolean);
  return {
    query: found ? q : null,
    ignored: [...new Set([...ignored, ...left])],
  };
}

export function toQuery(
  text: string,
  d: Day,
  base: Query,
  checked: string[],
  all: string[],
) {
  return parseQuestion(text, d, base, checked, all).query;
}

export function summary(q: Query) {
  return (
    [
      ruleGroups(q).map(groupLabel).join(" 且 "),
      q.methods.map((m) => methodLabel(q, m)).join(q.union ? " ∪ " : " ∩ "),
    ]
      .filter(Boolean)
      .join(" · ") || "全部股票"
  );
}
export function difference(before: Security[], after: Security[]) {
  const a = new Set(before.map((s) => s.code)),
    b = new Set(after.map((s) => s.code));
  return {
    added: after.filter((s) => !a.has(s.code)),
    removed: before.filter((s) => !b.has(s.code)),
    kept: after.filter((s) => a.has(s.code)),
  };
}

/** 后续收盘折回研究日的价格单位，固定名单与观察线共用。示例未发生除权。 */
export function sinceResearch(
  start: Security,
  current: Pick<Security, "factor" | "close" | "r1">,
) {
  if (current.r1 == null) return null;
  let multiple: number;
  if (start.factor != null && current.factor != null)
    multiple = current.factor / start.factor;
  else if (start.factor == null && current.factor == null)
    multiple = current.close / start.close;
  else return null;
  const close = start.close * multiple;
  return Math.abs(close - start.close) < 1e-8
    ? { close: start.close, change: 0 }
    : { close, change: (multiple - 1) * 100 };
}

export function observeLine(
  start: Security,
  current: Pick<Security, "factor" | "close" | "r1">,
  watch: { low: number; high: number },
) {
  const relative = sinceResearch(start, current);
  if (!relative) return null;
  const { close, change } = relative;
  // 同一条线的等值口径用于触发、判读和距离文案，忽略复权因子序列化尾差。
  const equal = (line: number) => Math.abs(close - line) < 1e-8;
  const above = close > watch.high && !equal(watch.high),
    broken = close < watch.low || equal(watch.low);
  const highName = start.stage === "上行回调" ? "原 MA5" : "前高";
  const lowName = start.stage === "上行回调" ? "原 MA20" : "前低";
  const line = broken ? watch.low : watch.high;
  const margin = close - line;
  const distance = equal(line)
    ? "等于" + (broken ? lowName : highName)
    : (margin > 0 ? "高于" : "低于") +
      (broken ? lowName : highName) +
      " " +
      fmt(Math.abs(margin)) +
      " 元";
  let label = broken ? "失守下沿" : above ? "突破上沿" : "区间内";
  if (start.stage === "上行回调")
    label = broken ? "走弱" : above ? "走强" : "震荡";
  else if (start.close > watch.high && !broken)
    label = above
      ? change < 0
        ? "突破后回落"
        : change > 0
          ? "突破延续"
          : "守住前高"
      : "回到区间";
  else if (start.close <= watch.low)
    label = broken ? "仍在低位" : above ? "突破上沿" : "收回前低";
  return { ...relative, label, broken, above, distance };
}

export function comparePeriod(rows: Security[], days: 5 | 20) {
  const value = (s: Security) => (days === 5 ? s.r5 : s.r20);
  const best = rows
    .filter((s) => value(s) != null)
    .sort((a, b) => value(b)! - value(a)!)[0];
  return {
    best,
    value,
    excess: best ? (days === 5 ? best.excess5 : best.excess) : null,
  };
}

// 只列真正跨过门槛的条件。并集中的另一张榜可能两天都没入选。
export function changeReason(
  before: Security | undefined,
  after: Security | undefined,
  q: Query,
  demo: boolean,
) {
  if (!before || !after) return "当期缺少证券记录";
  const a = explain(before, q, demo),
    b = explain(after, q, demo);
  const reason = a.flatMap((old, i) => {
    const next = b[i];
    if (old.pass === next.pass) return [];
    const value = (r: typeof old) =>
      r.pass === null
        ? "资料不足"
        : r.value == null
          ? r.pass
            ? "命中"
            : "未命中"
          : typeof r.value === "number"
            ? (Number.isInteger(r.value) ? r.value : fmt(r.value)) + r.unit
            : r.value;
    return [old.label + "　" + value(old) + " → " + value(next)];
  });
  return reason.join(" · ") || "比较范围或成员变化";
}

export function isFollowup(text: string) {
  return /其中|这些|勾选|已选|在此基础上|继续筛|再加|再筛|再看|改为|改成|调到|重排|重新排名|放宽|收紧|换成|改到|换到|全行业|刚才|上次|原来|上面|之前|不变|保留|只改|加上|删掉|移除|切换|调整/.test(
    text,
  );
}
export function queryContext(q: Query, question: string) {
  const r = prefs.rules;
  return {
    scope: q.subset
      ? (q.subsetSource === "picked" ? "勾选" : "当前结果") +
        " " +
        q.subset.length +
        " 只"
      : "全部范围",
    defaults: {
      trend: r.trend,
      momentum: r.momentum,
      join: r.join === "交集" ? "intersection" : "union",
    },
    current:
      prefs.research.follow && (q.subset || isFollowup(question))
        ? {
            groups: ruleGroups(q).map((g) =>
              g.map((c) => [c.key, c.op, c.value]),
            ),
            ranks: Object.fromEntries(
              q.methods.filter(isBoard).map((m) => [m, limit(q, m)]),
            ),
            join: q.union ? "union" : "intersection",
            industry: q.industry || undefined,
            rerank: q.local || undefined,
            strategies:
              q.methods.filter((m) => !isBoard(m)).join(",") || undefined,
          }
        : undefined,
  };
}

export type Patch = {
  ranks: Partial<Record<BoardMethod, number>>;
  join?: "intersection" | "union" | null;
  remove: string[];
};
export function editQuery(base: Query, patch: Patch, changes: Clause[][]) {
  const remove = new Set(patch.remove);
  let q = { ...base, methods: base.methods.filter((m) => !remove.has(m)) };
  if (patch.join) q.union = patch.join === "union";
  for (const m of ["trend", "momentum"] as const) {
    const k = patch.ranks[m];
    if (k === undefined) continue;
    if (!Number.isInteger(k) || k < 1) throw Error("榜单名额必须是正整数。");
    if (!q.methods.includes(m)) q.methods.push(m);
    q = withLimit(q, m, k);
  }
  const keys = new Set(changes.flat().map((c) => c.key));
  const keep = ruleGroups(base)
    .map((g) => g.filter((c) => !remove.has(c.key) && !keys.has(c.key)))
    .filter((g) => g.length);
  q.rules = flattenGroups([...keep, ...changes]);
  q.logic = "and";
  return q;
}
export function queryDiff(old: Query, q: Query) {
  const diff: string[] = [];
  if (old.union !== q.union && q.methods.length > 1)
    diff.push(q.union ? "交集 → 并集" : "并集 → 交集");
  for (const m of q.methods) {
    if (!old.methods.includes(m)) diff.push("增加" + methodLabel(q, m));
    else if (isBoard(m) && limit(old, m) !== limit(q, m))
      diff.push(methods[m] + "前 " + limit(old, m) + " → 前 " + limit(q, m));
  }
  for (const m of old.methods)
    if (!q.methods.includes(m)) diff.push("移除" + methods[m]);
  const a = ruleGroups(old).map(groupLabel),
    b = ruleGroups(q).map(groupLabel);
  for (const g of a) if (!b.includes(g)) diff.push("移除" + g);
  for (const g of b) if (!a.includes(g)) diff.push("加入" + g);
  if (
    old.industry !== q.industry ||
    old.local !== q.local ||
    old.subset !== q.subset
  )
    diff.push("调整范围");
  return diff.join(" · ");
}

export const dual = (q: Query) =>
  q.methods.includes("trend") && q.methods.includes("momentum");
export function groupOf(s: Security, q: Query) {
  const t = methodHit(s, "trend", q, false),
    m = methodHit(s, "momentum", q, false);
  return t && m ? "两榜都有" : t ? "仅趋势" : m ? "仅动量" : "两榜均未入选";
}
export function retainedReason(x: Security, y: Security, q: Query) {
  if (!dual(q)) return "持续满足研究条件";
  const before = groupOf(x, q),
    now = groupOf(y, q);
  const moves = (m: BoardMethod) =>
    (rank(x, q, m) ?? "—") + " → " + (rank(y, q, m) ?? "—");
  const why = q.methods
    .filter(isBoard)
    .filter((m) => methodHit(y, m, q, false))
    .map((m) => methods[m] + "前 " + limit(q, m))
    .join("、");
  return (
    before +
    " → " +
    now +
    "。趋势 " +
    moves("trend") +
    " 名，动量 " +
    moves("momentum") +
    " 名。" +
    (why ? "仍满足" + why + "。" : "由其他策略入选。")
  );
}
export function transfers(
  prior: Map<string, Security>,
  kept: Security[],
  q: Query,
) {
  return dual(q)
    ? kept.filter((s) => groupOf(prior.get(s.code)!, q) !== groupOf(s, q))
    : [];
}
export function periodShift(start: Day, end: Day, q: Query) {
  if (
    !q.rules.some((c) => c.key === "positive" || c.key === "income") &&
    !q.methods.includes("quality")
  )
    return "";
  const a = start.finance,
    b = end.finance;
  if (a?.period === b?.period && a?.years.at(-1) === b?.years.at(-1)) return "";
  return (
    "报告期变化　" +
    (a?.period ?? "—") +
    " → " +
    (b?.period ?? "—") +
    "，现金流年报窗口 " +
    (a?.years.join("/") ?? "—") +
    " → " +
    (b?.years.join("/") ?? "—") +
    "。缺报记为资料不足。"
  );
}

export function lines(s: Security) {
  if (s.stage === "资料不足" || s.ma5 == null || s.ma20 == null) return null;
  if (s.stage === "上行回调") return { high: s.ma5, low: s.ma20 };
  return s.high20 != null && s.low20 != null
    ? { high: s.high20, low: s.low20 }
    : null;
}
