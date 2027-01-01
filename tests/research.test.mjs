import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  toQuery,
  parseQuestion,
  namedCompanies,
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
