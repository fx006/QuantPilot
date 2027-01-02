import type { Work } from "./common";
import type { Report } from "./Reports";
import {
  sec,
  signed,
  fmt,
  isBoard,
  rank,
  groupOf,
  dual,
  methodLabel,
  explain,
} from "./research";

// 判断只组织当前可见的证据；技术阶段与选股标准均由现有引擎给出。
export function assess(w: Work, report?: Report | null) {
  const { stock: s, d, q } = w;
  const t = sec(d, s),
    a = report?.current,
    b = report?.prior;
  const hit = w.result.rows.some((row) => row.code === s.code);
  const over = s.r1 != null && t?.median != null ? s.r1 - t.median : null;
  const strong =
    s.r1 != null &&
    s.excess != null &&
    s.excess > 0 &&
    s.ma20 != null &&
    s.close > s.ma20;
  const weak =
    s.r1 != null &&
    s.excess != null &&
    s.excess < 0 &&
    s.ma20 != null &&
    s.close < s.ma20;
  const price =
    s.r1 == null
      ? "当日行情不足"
      : strong
        ? "走势强于同行"
        : weak
          ? "走势弱于同行，短线偏弱"
          : s.stage + "，等待量价确认";
  const cash =
    a?.cash != null && b?.cash != null && b.cash > 0
      ? 100 * (a.cash / b.cash - 1)
      : null;
  const profit =
    a?.profit != null && b?.profit != null
      ? b.profit > 0 && a.profit < 0
        ? "由盈转亏"
        : b.profit < 0 && a.profit > 0
          ? "扭亏为盈"
          : b.profit > 0
            ? "同比" + signed((a.profit / b.profit - 1) * 100, 1)
            : a.profit > b.profit
              ? "改善"
              : a.profit === b.profit
                ? "持平"
                : "减少"
      : "";
  const worse = a?.profit != null && b?.profit != null && a.profit < b.profit;
  const title =
    price +
    (worse && cash != null && cash < 0
      ? "，近期盈利与经营现金流转弱"
      : worse
        ? "，近期盈利转弱"
        : cash != null && cash < 0
          ? "，经营现金流回落"
          : profit === "扭亏为盈"
            ? "，盈利转正"
            : cash != null &&
                cash > 0 &&
                a?.profit != null &&
                b?.profit != null &&
                a.profit > b.profit
              ? "，经营表现改善"
              : "");
  const board = q.methods.filter(isBoard);
  const ranks =
    "趋势第 " +
    (rank(s, q, "trend") ?? "—") +
    "，动量第 " +
    (rank(s, q, "momentum") ?? "—");
  const source = hit
    ? "本次入选" +
      (dual(q) ? " · " + groupOf(s, q) : "") +
      "。" +
      (board.length
        ? board.map((m) => methodLabel(q, m)).join(q.union ? " ∪ " : " ∩ ") +
          "。"
        : "")
    : "";
  const annual =
    s.positive == null || !d.finance
      ? ""
      : " " +
        d.finance.years[0] +
        " 至 " +
        d.finance.years.at(-1) +
        " 年经营现金流" +
        (s.positive ? "均为正。" : "未连续为正。");
  const match = hit
    ? explain(s, q, w.demo)
        .filter((x) => x.pass)
        .map((x) => x.label)
        .join("、")
    : "";
  const why =
    source +
    (hit && !board.length && match ? match + "。" : "") +
    ranks +
    "。" +
    annual;
  const market =
    "20 日收益 " +
    signed(s.r20) +
    "，行业超额 " +
    signed(s.excess, 2, " 个百分点") +
    "。今日" +
    (t?.name ?? "同行") +
    "中位数 " +
    signed(t?.median) +
    "，个股" +
    signed(s.r1) +
    "。";
  const financial = report
    ? [
        cash == null
          ? a?.cash != null
            ? "经营现金流 " + fmt(a.cash) + " 亿元"
            : ""
          : "经营现金流同比" +
            (cash < 0 ? "下降" : cash > 0 ? "增长" : "持平") +
            (cash === 0 ? "" : fmt(Math.abs(cash), 1) + "%"),
        profit ? "归母净利润" + profit : "",
      ]
        .filter(Boolean)
        .join("，")
    : "";
  const detail = financial
    ? report!.period + " 报告期，" + financial + "。"
    : "";
  const opposite =
    over != null && over < 0
      ? "今日落后同行 " + fmt(-over) + " 个百分点。"
      : s.volRatio != null && s.volRatio < 100
        ? "成交量低于前五日中位数。"
        : weak && over != null && over > 0
          ? "今日已跑赢同行 " + fmt(over) + " 个百分点，留意反弹。"
          : "";
  const negatives =
    worse || (cash != null && cash < 0)
      ? detail
      : weak && detail
        ? detail
        : opposite || detail;
  const focus =
    hit && board.length
      ? board.map((m) => methodLabel(q, m)).join("、")
      : "MA20 " + fmt(s.ma20) + " 元";
  const next =
    (hit && board.length ? "跟踪能否保持在" : "关注收盘相对") +
    focus +
    (hit && board.length ? "" : "的位置") +
    (worse || (cash != null && cash < 0)
      ? "，并核对下一期利润和现金流能否改善。"
      : s.excess != null && s.excess < 0
        ? "，观察行业超额能否转正。"
        : "，观察行业超额能否保持为正。");
  return {
    title,
    why,
    market,
    financial: detail,
    against: negatives,
    next,
    match,
    hit,
  };
}
