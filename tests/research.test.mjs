import test from "node:test";
import assert from "node:assert/strict";
import {
  results,
  fresh,
  toQuery,
  parseQuestion,
  editQuery,
  queryContext,
  retainedReason,
  transfers,
  studyStocks,
  rank,
  namedCompanies,
  boardComparison,
  changeReason,
  comparePeriod,
  observeLine,
  clause,
} from "../apps/web/src/research.ts";

const day = { source: "BaoStock", sectors: [] };
const parse = (text, base = fresh(false)) => toQuery(text, day, base, [], []);
test("完整新查询不继承旧条件，严格比较与周期按原句执行", () => {
  const old = parse("非ST，近20日涨幅大于10%，市盈率小于30倍");
  const text = "只看主板非ST，近5日振幅低于5%，近20日跑赢同行，市盈率低于18倍";
  const expected = [
    clause("board"),
    clause("st"),
    clause("amp5"),
    clause("excess"),
    clause("pe", 18, "<"),
  ];
  assert.deepEqual(parse(text, old).rules, expected);
  assert.deepEqual(parse(text, { ...old, text, rules: [] }).rules, expected);
  assert.deepEqual(parse("市盈率低于18.5倍").rules, [clause("pe", 18.5, "<")]);
  assert.deepEqual(parse("市盈率大于30倍").rules, [clause("pe", 30, ">")]);
  assert.deepEqual(parse("近30日涨幅大于5%，近5日跑赢同行").rules, [
    clause("r30", 5, ">"),
    clause("excess5"),
  ]);
  assert.equal(parse("四因子趋势前5名").k, 5);
  const mixed = parseQuestion("非ST，近120日涨幅大于5%", day, old, [], []);
  assert.deepEqual(mixed.ignored, ["近120日涨幅大于5%"]);
  assert.deepEqual(mixed.query.rules, [clause("st")]);
});
test("点名与比较使用同一公司和周期", () => {
  const a = { name: "云岫电子", code: "QP003", r5: 1, r20: -1, excess5: 0.5 },
    b = { name: "澄芯科技", code: "QP001", r5: -1, r20: 1 };
  assert.deepEqual(namedCompanies("云岫电子今天为什么下跌？", [a, b]), [a]);
  assert.equal(namedCompanies("QP001 和云岫电子", [a, b]).length, 2);
  assert.equal(comparePeriod([a, b], 5).excess, 0.5);
  assert.equal(comparePeriod([a, b], 20).best, b);
});
test("除权不误报失守，突破后回落与守住前高可同时成立", () => {
  const a = observeLine(
    { close: 10, factor: 2 },
    { close: 9, factor: 2, r1: 0 },
    { low: 9.8, high: 10.5 },
  );
  assert.equal(a.close, 10);
  assert.equal(a.broken, false);
  const b = observeLine(
    { close: 14.4 },
    { close: 13.52, r1: -6.11 },
    { low: 11, high: 13.38 },
  );
  assert.equal(b.label, "突破后回落");
  assert.equal(b.change.toFixed(2), "-6.11");
  assert.equal(b.distance, "高于前高 0.14 元");
});

test("板块并集只作用于该组，同行基准与同行范围各自生效", () => {
  const sample = {
    ...day,
    finance: { years: [2023, 2024, 2025] },
    stocks: [
      {
        code: "a",
        sector: "A",
        board: "主板",
        st: false,
        pe: 12,
        excess: 5,
        positive: true,
      },
      {
        code: "b",
        sector: "B",
        board: "创业板",
        st: false,
        pe: 16,
        excess: 2,
        positive: true,
      },
      {
        code: "c",
        sector: "B",
        board: "主板",
        st: true,
        pe: 16,
        excess: 1,
        positive: true,
      },
      {
        code: "d",
        sector: "A",
        board: "科创板",
        st: false,
        pe: 24,
        excess: -1,
        positive: true,
      },
    ],
  };
  const filter = (text) =>
    results(
      sample,
      parseQuestion(text, sample, fresh(false), [], [], {
        name: "甲公司",
        code: "a",
        sector: "A",
      }).query,
    ).rows.map((s) => s.code);
  assert.deepEqual(filter("主板或创业板，非ST，市盈率低于18倍"), ["a", "b"]);
  const question = "非ST，近20日跑赢同行，连续三年经营现金流为正";
  assert.deepEqual(filter(question), ["a", "b"]);
  assert.deepEqual(filter("只在这家公司的同行中筛选，" + question), ["a"]);
});
test("交集先分别截榜，名额不随语序变化", () => {
  const d = {
    ...day,
    stocks: [
      { code: "a", trend: 6, momentum: 6 },
      { code: "b", trend: 5, momentum: 9 },
    ],
  };
  for (const question of [
    "四因子趋势前5名和纯动量前10名的交集",
    "纯动量前10名和四因子趋势前5名的交集",
  ]) {
    const q = parse(question);
    assert.deepEqual(q.limits, { trend: 5, momentum: 10 });
    assert.deepEqual(
      results(d, q).rows.map((s) => s.code),
      ["b"],
    );
  }
});
test("分组对照使用原榜名次，换日只解释跨过门槛的项目", () => {
  const q = parse("四因子趋势前5名和纯动量前10名的并集");
  const d = {
    ...day,
    stocks: [
      { code: "a", trend: 1, momentum: 23, excess: 7 },
      { code: "b", trend: 4, momentum: 15, excess: 5 },
      { code: "c", trend: 6, momentum: 2 },
      { code: "d", trend: 3, momentum: 3 },
    ],
  };
  const x = boardComparison(d, q);
  assert.deepEqual(
    x.groups.map((g) => g.rows.map((s) => s.code)),
    [["a", "b"], ["d"], ["c"]],
  );
  assert.equal(x.groups[0].excess, 6);
  assert.equal(x.groups[1].activity, null);
  assert.equal(
    changeReason(
      { ...d.stocks[0], trend: 8, momentum: 16 },
      d.stocks[0],
      q,
      false,
    ),
    "四因子趋势 · 全市场前 5　8 名 → 1 名",
  );
});
test("复权尾差在观察线等值判断中采用同一精度", () => {
  const result = observeLine(
    { close: 10, factor: 1 },
    { close: 10, r1: 0, factor: 1.0000000001 },
    { low: 10, high: 11 },
  );
  assert.equal(result.broken, true);
  assert.equal(result.distance, "等于前低");
});

test("局部追问只改点名项，原问句、固定成员和各自名额独立保留", () => {
  const q = parse(
    "主板或创业板，非ST，近20日跑赢同行，四因子趋势前100名和纯动量前80名的并集",
  );
  const intersection = editQuery(
    q,
    { remove: [], ranks: {}, join: "intersection" },
    [],
  );
  assert.equal(intersection.union, false);
  assert.deepEqual(intersection.rules, q.rules);
  const selected = { ...q, subset: ["a", "b"], subsetSource: "result" };
  const revised = editQuery(selected, { remove: [], ranks: { trend: 50 } }, []);
  assert.deepEqual(revised.limits, { trend: 50, momentum: 80 });
  assert.ok(revised.union);
  assert.deepEqual(revised.subset, selected.subset);
  assert.equal(q.limits.trend, 100);
  const context = queryContext(selected, "只改趋势");
  assert.equal(context.current.join, "union");
  assert.equal(context.current.subset, undefined);
  const text = "非ST，近20日收益率低于-5%，市盈率低于18.5倍";
  assert.equal(queryContext(q, text).current, undefined);
  assert.deepEqual(parse(text, q).rules, [
    clause("st"),
    clause("r20", -5, "<"),
    clause("pe", 18.5, "<"),
  ]);
});
test("入选理由变化是留存的子集，个人权重不改原版趋势", () => {
  const q = parse("四因子趋势前100名和纯动量前80名的并集");
  const a = { code: "a", trend: 1, momentum: 24, parts: [100, 80, 90, 20] };
  const b = { code: "b", trend: 2, momentum: 68, parts: [20, 40, 80, 60] };
  const next = { ...a, trend: 280, momentum: 23 };
  assert.deepEqual(
    transfers(
      new Map([
        ["a", a],
        ["b", b],
      ]),
      [next, b],
      q,
    ),
    [next],
  );
  assert.match(
    retainedReason(a, next, q),
    /两榜都有 → 仅动量.*1 → 280.*24 → 23.*前 80/,
  );
  const own = { ...q, weights: [0, 0, 0, 100] };
  const rows = studyStocks({ ...day, stocks: [a, b] }, own);
  assert.equal(rank(rows[1], own, "trend"), 1);
  assert.equal(rank(b, q, "trend"), 2);
});
