import { useState } from "react";
import {
  Search,
  Bell,
  GitCompareArrows,
  Sparkles,
  FileText,
  ChevronRight,
} from "lucide-react";
import {
  Props,
  Link,
  Seg,
  DateBtn,
  useBars,
  Change,
  Empty,
  backLink,
  Ai,
} from "./common";
import {
  lines,
  rank,
  fmt,
  codeText,
  sec,
  signed,
  tone,
  clause,
  fresh,
  Num,
} from "./research";
import { Chart, Candles } from "./Charts";
import { prefs, money } from "./preferences";
import { assess } from "./assessment";
import { Reports } from "./Reports";
export const financeDemo: Record<
  string,
  [number, number, number, number, number]
> = {
  QP001: [13.1, 16.8, 15.7, 24, 0.49],
  QP003: [9.6, 10.2, 12.9, 12.4, 0.93],
  QP005: [5.7, 6.3, 7.1, 16.2, 1.17],
};
export function Pair({ t, v }: { t: string; v: React.ReactNode }) {
  return (
    <div className="split mt12 f14">
      <span className="muted">{t}</span>
      <span className="medium end">{v}</span>
    </div>
  );
}
function Finance({ w }: Props) {
  const s = w.stock,
    data = financeDemo[s.code];
  const peers = w.d.stocks
    .filter((a) => a.sector === s.sector && a.pe != null && a.pe > 0)
    .sort((a, b) => a.pe! - b.pe!);
  const median = peers.length
    ? (peers[Math.floor((peers.length - 1) / 2)].pe! +
        peers[Math.floor(peers.length / 2)].pe!) /
      2
    : null;
  function same() {
    const query = {
      ...fresh(w.demo),
      industry: s.sector || "",
      text: "同行中连续三年经营现金流为正的公司",
      rules: [clause("positive")],
    };
    w.reset(query);
    w.go("screen");
  }
  return (
    <>
      {s.code === "QP001" && (
        <div className="insight">
          <Ai />
          <div className="grow">
            <b>利润增长，现金流为何没跟上？</b>{" "}
            应收账款和存货增幅均高于营收，资金可能被占用。还需结合回款及周转情况核实。
          </div>
          <Link onClick={() => w.open("report")}>核对报告</Link>
        </div>
      )}
      <div className="grid sides">
        <div className="card pad">
          <div className="cardhead">
            <h2>{s.name} · 经营质量</h2>
            {data && <span className="tag blue">模拟财报</span>}
          </div>
          {s.code === "QP001" ? (
            <>
              <Chart
                height={242}
                option={{
                  color: ["#4678f4", "#66cbb8"],
                  legend: { top: 0 },
                  grid: { left: 35, top: 60, bottom: 31, right: 10 },
                  xAxis: {
                    type: "category",
                    data: [
                      "2022 Q3",
                      "2023 Q3",
                      "2024 Q3",
                      "2025 Q3",
                      "2026 Q3",
                    ],
                  },
                  yAxis: { type: "value" },
                  series: [
                    { name: "归母净利润", data: [9.3, 12.4, 10.5, 15, 18.6] },
                    { name: "经营现金流", data: [8.8, 10.6, 12.1, 11.3, 9.2] },
                  ].map((r) => ({
                    ...r,
                    type: "bar",
                    barMaxWidth: 32,
                    label: { show: true, position: "top" },
                  })),
                }}
              />
              <p className="note">
                同期间 1 至 9 月 · 亿元。经营现金流 / 归母净利润由 0.75 降至
                0.49，同行中位数为 0.86。
              </p>
            </>
          ) : data ? (
            <>
              <p>
                2026 年前三季度归母净利润同比增长 {data[3]}%，经营现金流 /
                归母净利润为 {data[4]}。
              </p>
              {data.slice(0, 3).map((v, i) => (
                <Pair key={i} t={2023 + i + " 年经营现金流"} v={v + " 亿元"} />
              ))}
              <div className="note mt24">
                此公司仅有年度现金流与部分三季报示例，不引用其他公司的财报。
              </div>
            </>
          ) : (
            <Empty>
              <h3>{s.name} 的历年财报暂未接入</h3>
              <p className="mt12">
                本页保留 {w.d.date} 与当前公司，可继续查看估值或同行对比。
              </p>
              {w.demo && (
                <button
                  className="btn mt16"
                  onClick={() => w.inspect("QP001", 1)}
                >
                  另看澄芯科技财报示例
                </button>
              )}
            </Empty>
          )}
        </div>
        <div className="card pad">
          <h2>估值与同行</h2>
          {s.code === "QP001" && (
            <p className="muted mt16">
              主营模拟芯片设计和封测服务。模拟芯片贡献 68% 营收与 76% 毛利。
            </p>
          )}
          <Pair
            t="市盈率 TTM"
            v={s.pe != null && s.pe <= 0 ? "亏损" : fmt(s.pe)}
          />
          <Pair t="同行市盈率中位数" v={w.demo ? "31.40" : fmt(median)} />
          <Pair t="市净率" v={fmt(s.pb)} />
          <div className="rule" />
          <div className="note">
            按行业内市盈率为正的公司比较。估值日期 {w.d.date}。
          </div>
          {w.demo ? (
            <button className="btn tinted full mt20" onClick={same}>
              筛出连续三年经营现金流为正的同行
            </button>
          ) : (
            <button
              className="btn tinted full mt20"
              onClick={() => {
                w.reset({
                  ...fresh(false),
                  industry: s.sector || "",
                  rules: [clause("pe")],
                  text: "同行中市盈率不高于 30 倍",
                });
                w.go("screen");
              }}
            >
              筛选同行估值
            </button>
          )}
        </div>
      </div>
      {s.code === "QP001" && (
        <div className="card pad">
          <div className="cardhead">
            <h2>财务变化 · 2026 年三季报</h2>
            <Link onClick={() => w.open("report")}>模拟原文定位</Link>
          </div>
          <div className="tablebox">
            <table>
              <thead>
                <tr>
                  <th className="left">关键项目（亿元）</th>
                  <th>本期</th>
                  <th>上年同期</th>
                  <th>同比变化</th>
                  <th>行业同比中位数</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["营业收入", 126.4, 109.2, 15.8, 10.2],
                  ["归母净利润", 18.6, 15, 24, 12.5],
                  ["经营活动现金流量净额", 9.2, 11.3, -18.6, 4.2],
                  ["应收账款 · 期末", 38.4, 27.6, 39.1, 12.3],
                  ["存货 · 期末", 24.5, 19.1, 28.3, 9.1],
                ].map(([t, a, b, x, y]) => (
                  <tr key={t}>
                    <td className="left">{t}</td>
                    <td>{a}</td>
                    <td>{b}</td>
                    <td>
                      <Change x={+x} />
                    </td>
                    <td>{signed(+y, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
function Forecast({ w }: Props) {
  const values = (
    {
      QP001: [47.8, 53.6, 0.42, 2, 49.4],
      QP002: [51.3, 53.1, 0.36, 3, 48.9],
      QP003: [52.6, 61.2, 0.81, 1, 57],
    } as Record<string, number[]>
  )[w.stock.code];
  return (
    <div className="grid two">
      <div className="card pad">
        <h2>次日方向</h2>
        <p className="muted mt12">下一交易日收盘高于今天的概率</p>
        {values ? (
          <div className="numbers mt16">
            {fmt(values[0], 1)}% <span className="tag">示意</span>
          </div>
        ) : (
          <Empty>历史样本尚未训练，不显示示例概率</Empty>
        )}
        <p className="note mt16">
          按趋势、反转、量价、行业相对强度、市场环境和形态六组历史状态估计。
        </p>
      </div>
      <div className="card pad">
        <h2>三日扣费盈利 V1</h2>
        {values ? (
          <>
            <Pair t="原始概率" v={values[1] + "%"} />
            <Pair t="预期净收益" v={signed(values[2])} />
            <Pair t="候选 16 只 · 原始名次" v={"第 " + values[3] + " 名"} />
            <Pair t="校准后概率" v={fmt(values[4], 1) + "%"} />
            <div className="paper mt16">
              偏移 −4.2 个百分点，{values[4] >= 50 ? "达到" : "低于"} 50% 门槛，
              {values[4] >= 50 ? "入选" : "未入选"}。趋势第 {w.stock.trend}{" "}
              名衡量相对强度，与概率榜独立。以上为模拟结果。
            </div>
          </>
        ) : (
          <Empty>当前公司暂无模型结果。可以先跟踪五日收盘情景。</Empty>
        )}
        <button className="link mt16" onClick={() => w.open("models")}>
          研究口径与原始前三 <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
export function Stock({ w }: Props) {
  const { stock: s, d } = w,
    t = sec(d, s);
  const [short, setShort] = useState(prefs.research.bars === 20 ? 1 : 0);
  const present = w.map.has(w.active);
  const bars = useBars(d.date, present ? [s.code] : [])[s.code] || [];
  if (!present)
    return (
      <main className="content">
        <div className="card pad">
          <h2>{codeText(w.active)} 在所选日期没有行情</h2>
          <div className="row mt16">
            <DateBtn w={w} />
            <Link onClick={() => w.open("search")}>切换公司</Link>
          </div>
        </div>
      </main>
    );
  const judgement = assess(w, w.report);
  const levels = lines(s);
  const isPull = s.stage === "上行回调";
  const peer = () => {
    const sample =
      w.demo && s.sector === "0"
        ? ["QP001", "QP003", "QP005"].map((c) => w.map.get(c)!)
        : d.stocks
            .filter((a) => a.sector === s.sector && a.trend)
            .sort((a, b) => a.trend! - b.trend!);
    w.compare([s, ...sample.filter((a) => a.code !== s.code).slice(0, 2)]);
  };
  const observed = w.personal.find(
    (item) => item.watch && item.ids?.includes(s.code) && item.date === d.date,
  );
  const delta = s.r1 != null && t ? s.r1 - t.median : null;
  const against =
    s.code === "QP001"
      ? "前三季度利润增长 24%，经营现金流却下降 18.6%。"
      : s.r1 == null
        ? "当日没有可比行情。"
        : delta != null && delta < 0
          ? "今日落后同行中位数 " +
            fmt(-delta) +
            " 个百分点，需观察是否继续转弱。"
          : s.excess != null && s.excess < 0
            ? "虽然当日相对抗跌，20 日仍落后同行 " +
              fmt(-s.excess) +
              " 个百分点。"
            : s.volRatio != null && s.volRatio < 100
              ? "成交量低于前五日中位数，持续性仍需放量验证。"
              : "若跌破前低或行业参与度下降，需重新判断强度。";
  return (
    <main className="content stack">
      <section className="card stockHeader">
        <div className="pad split wrap">
          <div className="row gap16 wrap">
            <div>
              <div className="row gap10">
                <h1>{s.name}</h1>
                {prefs.display.code && (
                  <span className="muted num">{codeText(s.code)}</span>
                )}
                <button
                  aria-label="切换公司"
                  className="icoBtn"
                  onClick={() => w.open("search")}
                >
                  <Search size={18} />
                </button>
              </div>
              <div className="row mt4">
                {t && (
                  <Link onClick={() => w.industryPage(t.id)} gray>
                    {t.name}
                  </Link>
                )}
                <DateBtn w={w} />
              </div>
            </div>
            <i className="divider" />
            <div className={"row gap12 " + tone(s.r1)}>
              <b className="num numbers">{fmt(s.close)}</b>
              <b>{signed(s.r1)}</b>
            </div>
            <div className="row stockQuick gap16 f13 muted">
              <span>
                20 日　
                <Change x={s.r20} />
              </span>
              <span>
                {w.q.weights ? "个人趋势" : w.q.local ? "行业趋势" : "趋势"}　
                <b className="ink">
                  {rank(s, w.q, "trend")
                    ? "第 " + rank(s, w.q, "trend") + " 名"
                    : "—"}
                </b>
              </span>
            </div>
          </div>
          <div className="row gap10 wrap">
            {backLink(w)}
            <button className="btn" onClick={peer}>
              <GitCompareArrows size={16} />
              同业对比
            </button>
            <button className="btn primary" onClick={() => w.open("ask")}>
              <Sparkles size={16} />
              继续追问
            </button>
          </div>
        </div>
        <Seg
          tabs
          labels={["综合研判", "经营与估值", "走势与事件", "模型预测"]}
          idx={w.stockTab}
          set={w.setStockTab}
        />
      </section>
      {w.stockTab === 1 ? (
        w.demo ? (
          <Finance w={w} />
        ) : (
          <Reports w={w} key={s.code + d.date} />
        )
      ) : w.stockTab === 3 ? (
        <Forecast w={w} />
      ) : (
        <>
          <section className="card verdict">
            <div className="split">
              <h2 className="row">
                <Ai />
                {s.name} · {s.stage}
              </h2>
              <div className="row gap16">
                {w.canUse("stock") && (
                  <button
                    className="link"
                    disabled={!w.demo && w.report === undefined}
                    onClick={() => w.open("explain")}
                  >
                    <Sparkles size={15} />
                    模型解读
                  </button>
                )}
                <Link onClick={() => w.open("stage")}>判定依据</Link>
              </div>
            </div>
            {!w.demo && (
              <div className="overviewVerdict">
                <div className="decision">
                  <b className="f17">{judgement.title}</b>
                </div>
                <div className="decision">
                  {judgement.why}{" "}
                  {judgement.hit && (
                    <Link onClick={() => w.open("proof", s.code)}>
                      入选依据
                    </Link>
                  )}
                </div>
                {prefs.research.detail !== "简明" && (
                  <div className="decision">
                    {judgement.market} 成交量为前五日中位数的{" "}
                    {fmt(s.volRatio, 1)}%，MA20 为 {fmt(s.ma20)} 元。
                  </div>
                )}
                {prefs.research.detail === "详细" && (
                  <p className="note mt8">
                    {judgement.match}　市盈率 TTM{" "}
                    {s.pe != null && s.pe <= 0 ? "亏损" : fmt(s.pe)}，市净率{" "}
                    {fmt(s.pb)}，成交额 {money(s.amount)}。
                  </p>
                )}
                <div className="decision">
                  <b>交叉核对　</b>
                  {w.report === undefined
                    ? "正在读取公开财报…"
                    : judgement.against || against}{" "}
                  <Link onClick={() => w.setStockTab(1)}>经营与估值</Link>
                </div>
                <p className="note mt8">{judgement.next}</p>
              </div>
            )}
            {w.stockQuestion && (
              <div className="decision">
                <b>针对「{w.stockQuestion}」</b>　{s.name}今日 {signed(s.r1)}
                {s.r1 != null &&
                  ((/下跌|大跌/.test(w.stockQuestion) && s.r1 >= 0) ||
                    (/上涨|大涨/.test(w.stockQuestion) && s.r1 <= 0)) &&
                  "（所选日期的涨跌方向与问句不一致，请核对日期）"}
                ，行业中位数 {signed(t?.median)}，市场中位数{" "}
                {signed(d.breadth.at(-1)?.median)}。
                {s.event
                  ? "已披露的" +
                    s.event +
                    "进展与涨跌同日出现，仍需核对实际影响。"
                  : "未核实相关直接公告，现有量价信息不能确定消息原因。"}
              </div>
            )}
            {w.demo && (
              <>
                <div className="decision">
                  近 20 日
                  {s.r20 == null ? "收益资料不足" : "累计 " + signed(s.r20)}
                  ，今日涨跌 {signed(s.r1)}，成交量为前五日中位数的{" "}
                  <b>{s.volRatio != null ? fmt(s.volRatio, 0) + "%" : "—"}</b>。
                  {s.ma20 != null
                    ? "收盘" +
                      (s.close > s.ma20
                        ? "高于"
                        : s.close < s.ma20
                          ? "低于"
                          : "位于") +
                      (s.ma20 > s.ma20past! ? "上行" : "当前") +
                      "的 MA20（" +
                      fmt(s.ma20) +
                      " 元）。"
                    : ""}
                </div>
                <div className="decision">
                  <b>还需核实　</b>
                  {against}{" "}
                  {levels && (
                    <>
                      后续若收盘不高于 <b>{fmt(levels.low)}</b> 元，复核原判断。
                    </>
                  )}
                </div>
              </>
            )}
          </section>
          <div className="grid sides">
            <div className="card pad">
              <div className="cardhead">
                <div className="row">
                  <h2>价格与成交量</h2>
                  <span className="tag">日 K · 研究日复权</span>
                </div>
                <Seg labels={["60 日", "20 日"]} idx={short} set={setShort} />
              </div>
              <Candles data={bars} n={short ? 20 : 60} />
              <div className="split note">
                <span>
                  此前 20 日收盘区间　{fmt(s.low20)} — {fmt(s.high20)}
                  　·　成交额 {money(s.amount)}
                </span>
                <Link gray onClick={() => w.open("sources")}>
                  数据口径
                </Link>
              </div>
            </div>
            <div className="card pad">
              <div className="cardhead">
                <h2>未来五日情景</h2>
                <span className="tag blue">固定观察线</span>
              </div>
              {levels ? (
                <>
                  <p className="note">
                    以 {d.date} 的
                    {isPull ? " MA5 和 MA20" : "前 20 日最高与最低收盘"}
                    为准，按后续每日收盘确认。
                  </p>
                  {[
                    [
                      isPull
                        ? "走强"
                        : s.close > levels.high
                          ? "守住前高"
                          : "突破前高",
                      "收盘 > " + fmt(levels.high),
                      isPull
                        ? "收复短期均线，核对量能与持续性。"
                        : s.close > levels.high
                          ? "仍高于原前高，涨跌需与研究日另比。"
                          : "突破原区间，检查是否同步放量。",
                      "up",
                    ],
                    [
                      isPull ? "震荡" : "区间内",
                      fmt(levels.low) + " < 收盘 ≤ " + fmt(levels.high),
                      "留意区间内量能和同行变化。",
                      "blue",
                    ],
                    [
                      isPull ? "走弱" : "触及下沿",
                      "收盘 ≤ " + fmt(levels.low),
                      "记录首次失守，重新判断走势。",
                      "down",
                    ],
                  ].map(([title, test, hint, c]) => (
                    <div key={title} className="scenario">
                      <div className="row gap12">
                        <span className={"tag " + c}>{title}</span>
                        <b>{test}</b>
                      </div>
                      <p className="note mt4">{hint}</p>
                    </div>
                  ))}
                  <button
                    className="btn full primary mt12"
                    onClick={() =>
                      observed
                        ? (w.setSavedId(observed.id), w.go("track"))
                        : w.save(s.name + " · 五日观察", "watch", levels)
                    }
                  >
                    <Bell size={16} />
                    {observed ? "查看已跟踪情景" : "跟踪五个交易日"}
                  </button>
                  <p className="note center mt8">
                    每日阶段使用新均线，原观察线保持不变。
                  </p>
                </>
              ) : (
                <Empty>近 60 个连续可比收盘不足，暂时无法确定观察区间。</Empty>
              )}
            </div>
          </div>
          <div className="grid sides">
            <div className="card pad">
              <div className="cardhead">
                <h2>行业地位与当日异动</h2>
                <Link onClick={peer}>对比同行</Link>
              </div>
              <div className="kpis">
                {[
                  ["今日个股", s.r1],
                  ["行业中位", t?.median],
                  ["市场中位", d.breadth.at(-1)?.median],
                  ["20 日行业超额", s.excess],
                ].map(([key, n], i) => (
                  <div className="kpi" key={key}>
                    <span>{key}</span>
                    <b className={tone(n as Num)}>
                      {signed(n as Num, 2, i === 3 ? " pp" : "%")}
                    </b>
                  </div>
                ))}
              </div>
              <p className="note mt16">
                {t
                  ? "同行 " +
                    t.count +
                    " 家可比，" +
                    t.up +
                    " 家上涨，20 日收益行业第 " +
                    (s.localR20 || "—") +
                    " 名。"
                  : ""}
                同日与行业差 {signed(delta, 2, " pp")}
                。量价与事项时间并列，只能提供核查线索。
              </p>
            </div>
            <div className="card pad">
              <div className="cardhead">
                <h2>{w.stockTab === 2 ? "事件进展" : "经营与估值"}</h2>
                <Link onClick={() => w.setStockTab(w.stockTab === 2 ? 1 : 2)}>
                  {w.stockTab === 2 ? "财务分析" : "事件进展"}
                </Link>
              </div>
              {w.stockTab === 2 ? (
                <>
                  {!w.demo ? (
                    <p className="note">
                      {w.dates.config.feed.notices
                        ? "按公开时间对照公告原文和披露后收益，可单独跟踪一则公告。"
                        : "已在系统设置中关闭公司公告。"}
                    </p>
                  ) : s.event ? (
                    <button
                      className="watchrow"
                      onClick={() => w.open("event")}
                    >
                      <FileText size={17} />
                      {s.name} · {s.event}进展 <span className="tag">示例</span>
                    </button>
                  ) : (
                    <p className="muted">
                      当前没有已核实的直接公告，无法据此解释涨跌。
                    </p>
                  )}
                </>
              ) : (
                <>
                  <Pair
                    t="市盈率 TTM"
                    v={s.pe != null && s.pe < 0 ? "亏损" : fmt(s.pe)}
                  />
                  <Pair t="市净率" v={fmt(s.pb)} />
                </>
              )}
            </div>
          </div>
          {!w.demo && w.stockTab === 2 && (
            <Reports events w={w} key={s.code + d.date} />
          )}
        </>
      )}
    </main>
  );
}
