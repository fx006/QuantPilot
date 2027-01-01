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
  revenueRank?: number;
  positive?: boolean;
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
export const fmt = (x: Num | undefined, n = 2) =>
  x == null ? "—" : x.toFixed(n);
export const signed = (x: Num | undefined, n = 2, suffix = "%") =>
  x == null ? "—" : (x > 0 ? "+" : "") + fmt(x, n) + suffix;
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
  industry: string;
  local: boolean;
  subset: string[] | null;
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
    union: false,
    k: 10,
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
export const rank = (s: Security, q: Query, kind: "trend" | "momentum") =>
  q.local ? (kind === "trend" ? s.localTrend : s.localMomentum) : s[kind];
export const score = (s: Security, q: Query) =>
  q.local ? (s.localScore ?? s.score) : s.score;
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
export function methodHit(
  s: Security,
  m: Method,
  q: Query,
  demo: boolean,
): Truth {
  if (m === "trend" || m === "momentum") {
    const n = rank(s, q, m);
    return n == null ? null : n <= q.k;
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
  let unknown = 0,
    total = 0;
  const rows: Security[] = [];
  const subset = q.subset ? new Set(q.subset) : null;
  for (const s of d.stocks) {
    if (subset && !subset.has(s.code)) continue;
    if (q.local && q.industry !== s.sector) continue;
    total++;
    const result = combine(
      [
        combine(
          q.rules.map((r) => hit(s, r, demo)),
          q.logic === "or",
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
    ...q.rules.map((r) => ({
      label: ruleLabel(r),
      pass: hit(s, r, demo),
      value: underlying(s, r),
      unit: fields[r.key][2],
    })),
    ...q.methods.map((m) => ({
      label: methods[m],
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
export function toQuery(
  text: string,
  d: Day,
  base: Query,
  checked: string[],
  all: string[],
): Query | null {
  const append =
    /其中|这些|勾选|已选|再加|再看|只看|改为|改成|重排|放宽|收紧|换成|改到|换到/.test(
      text,
    );
  const q: Query = {
    ...base,
    text,
    methods: append ? [...base.methods] : [],
    rules: append ? [...base.rules] : [],
    logic: append ? base.logic : /或者|或是|或/.test(text) ? "or" : "and",
    union: /并集|或/.test(text),
  };
  const group =
    d.sectors
      .filter((s) => text.includes(s.name) || text.includes(s.full))
      .sort((a, b) => b.name.length - a.name.length)[0] ??
    (text.includes("电子")
      ? d.sectors.find((s) => s.name.includes("电子"))
      : undefined);
  if (group) q.industry = group.id;
  if (/全市场|沪深全部/.test(text)) {
    q.industry = "";
    q.local = false;
    q.subset = null;
  }
  if (/重排|重新排名/.test(text) && q.industry) q.local = true;
  if (/勾选|已选/.test(text)) q.subset = checked;
  else if (/其中|这些/.test(text)) q.subset = all;
  if (/全行业/.test(text)) q.subset = null;
  const add = (k: Key, v?: number, op?: Clause["op"]) => {
    q.rules = q.rules.filter((r) => r.key !== k);
    q.rules.push(clause(k, v, op));
  };
  let found = !!group || /全行业|重排|全市场/.test(text);
  if (/持续走强|持续领先|行业.{0,8}跑赢/.test(text)) {
    add(
      "wins",
      Number(
        text
          .match(/(\d)\s*[天日]跑赢|跑赢.{0,4}(\d)\s*[天日]/)
          ?.slice(1)
          .find(Boolean) ?? 3,
      ),
    );
    found = true;
  }
  if (/龙头|领先股|同行前|价格领先/.test(text)) {
    q.rules = q.rules.filter((r) => r.key !== "leader" && r.key !== "income");
    add(
      /经营规模|营收|营业收入/.test(text) ? "income" : "leader",
      Number(text.match(/前\s*(\d+)%/)?.[1] || 10),
    );
    found = true;
  }
  if (
    /缩量|回踩|量能|量比/.test(text) ||
    (/(?:改到|收紧|调到|改为)\s*\d+%/.test(text) &&
      q.rules.some((r) => r.key === "pull"))
  ) {
    add(
      /回调|回踩/.test(text) || q.rules.some((r) => r.key === "pull")
        ? "pull"
        : "volRatio",
      Number(
        text.match(
          /(?:成交量|量能|量比|调至|调到|改到|改成|改为|收紧|回踩)[^%]{0,8}?(\d+)%/,
        )?.[1] ?? 70,
      ),
    );
    found = true;
  }
  if (/四因子|趋势榜|趋势前/.test(text)) {
    q.methods.push("trend");
    found = true;
  }
  if (/纯动量|动量榜/.test(text)) {
    q.methods.push("momentum");
    found = true;
  }
  if (/现金流/.test(text)) {
    add("positive");
    found = true;
  }
  if (/事件|签约|中标/.test(text)) {
    q.rules.push(clause("event", text.match(/签约|中标/)?.[0]));
    found = true;
  }
  if (/非\s*ST/i.test(text)) {
    add("st");
    found = true;
  }
  if (/估值|市盈率|便宜/.test(text)) {
    add("pe", Number(text.match(/市盈率\D*(\d+)/)?.[1] ?? 30));
    found = true;
  }
  if (/跑赢同行|跑赢行业/.test(text)) {
    add("excess");
    found = true;
  }
  if (/恐慌回升/.test(text)) {
    q.methods.push("panic");
    found = true;
  }
  const ret = text.match(
    /(5|10|20)?\s*日?涨幅\s*(大于|低于|超过|≥|≤|>|<)\s*(-?\d+(?:\.\d+)?)/,
  );
  if (ret) {
    add(
      ("r" + (ret[1] || 1)) as Key,
      Number(ret[3]),
      /低于|</.test(ret[2])
        ? "<"
        : ret[2] === "≤"
          ? "≤"
          : ret[2] === "≥"
            ? "≥"
            : ">",
    );
    found = true;
  }
  q.methods = [...new Set(q.methods)];
  return found ? q : null;
}
export function summary(q: Query) {
  return (
    [
      q.rules.map(ruleLabel).join(q.logic === "or" ? " 或 " : " 且 "),
      q.methods
        .map(
          (m) =>
            methods[m] + (["trend", "momentum"].includes(m) ? "前 " + q.k : ""),
        )
        .join(q.union ? " ∪ " : " ∩ "),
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
