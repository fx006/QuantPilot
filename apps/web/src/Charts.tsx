import { useEffect, useRef, useId } from "react";
import * as ec from "echarts/core";
import {
  LineChart,
  BarChart,
  CandlestickChart,
  TreemapChart,
} from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import { Bar, Security, fmt, signed } from "./research";
import { Props, useBars } from "./common";
ec.use([
  CanvasRenderer,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  LineChart,
  BarChart,
  CandlestickChart,
  TreemapChart,
]);
import { prefs, money } from "./preferences";
const palette = () =>
  prefs.display.color === "红涨绿跌"
    ? ["#ef5156", "#08a780"]
    : ["#08a780", "#ef5156"];
export const colors = [
  "#346af5",
  "#f1a22c",
  "#8a60de",
  "#13aa91",
  "#e85886",
  "#557585",
];
const font = '-apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
const xAxis = (data: string[]) => ({
  type: "category",
  data,
  axisTick: { show: false },
  axisLine: { lineStyle: { color: "#e1e8f3" } },
  axisLabel: { color: "#8692a8", hideOverlap: true, margin: 13 },
});
const yAxis = {
  type: "value",
  scale: true,
  splitNumber: 4,
  axisLabel: { color: "#8692a8" },
  splitLine: { lineStyle: { type: "dashed", color: "#e6ebf4" } },
};
const legend = {
  top: 0,
  left: 0,
  icon: "roundRect",
  itemHeight: 3,
  itemWidth: 14,
  itemGap: 18,
  textStyle: { color: "#627595" },
};
export function Chart({
  option,
  height,
}: {
  option: ec.EChartsCoreOption;
  height: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chart = ec.init(el.current!);
    chart.setOption({
      animation: false,
      textStyle: { fontFamily: font },
      color: colors,
      tooltip: { trigger: "axis", confine: true },
      ...option,
    });
    const resize = new ResizeObserver(() => chart.resize());
    resize.observe(el.current!);
    return () => {
      resize.disconnect();
      chart.dispose();
    };
  }, [option]);
  return <div ref={el} style={{ width: "100%", height }} />;
}
export function Spark({
  values,
  v,
  small = false,
}: {
  values: number[];
  v: number | null;
  small?: boolean;
}) {
  const [up, down] = palette();
  const id = useId();
  if (values.length < 2) return <span className="muted">—</span>;
  const low = Math.min(...values),
    range = Math.max(...values) - low || 1,
    color = (v ?? 0) >= 0 ? up : down;
  const points = values
    .map(
      (t, i) =>
        (i ? "L" : "M") +
        (i * 110) / (values.length - 1) +
        "," +
        (38 - ((t - low) * 35) / range),
    )
    .join("");
  return (
    <svg
      className={small ? "miniSpark" : "idxSpark"}
      viewBox="0 0 110 42"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".24" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 26H110" stroke="#dbe3ef" strokeDasharray="3 3" />
      <path d={points + "V42H0Z"} fill={"url(#" + id + ")"} />
      <path
        d={points}
        stroke={color}
        strokeWidth="1.6"
        fill="none"
        strokeLinejoin="round"
      />
    </svg>
  );
}
export function Candles({ data, n = 60 }: { data: Bar[]; n?: number }) {
  const [up, down] = palette();
  const a = data.slice(-n);
  if (!a.length)
    return (
      <div className="empty" style={{ height: 338 }}>
        读取日线…
      </div>
    );
  const dates = a.map((x) => x.date.slice(5).replace("-", "/"));
  return (
    <Chart
      height={338}
      option={{
        grid: [
          { top: 45, left: 50, right: 15, bottom: 112 },
          { left: 50, right: 15, bottom: 30, height: 67 },
        ],
        legend: { ...legend, data: ["MA5", "MA10", "MA20"] },
        axisPointer: { link: [{ xAxisIndex: "all" }] },
        xAxis: [
          { ...xAxis(dates), axisLabel: { show: false } },
          { ...xAxis(dates), gridIndex: 1 },
        ],
        yAxis: [
          {
            ...yAxis,
            axisLabel: { color: "#8491a7", formatter: (v: number) => fmt(v) },
          },
          {
            ...yAxis,
            gridIndex: 1,
            splitNumber: 2,
            axisLabel: {
              color: "#8491a7",
              fontSize: 10,
              formatter: (v: number) => v + "万",
            },
          },
        ],
        series: [
          {
            type: "candlestick",
            name: "日 K",
            data: a.map((x) =>
              [x.open, x.close, x.low, x.high].map((z) => +fmt(z)),
            ),
            itemStyle: {
              color: up,
              color0: down,
              borderColor: up,
              borderColor0: down,
            },
          },
          ...(["ma5", "ma10", "ma20"] as const).map((k, i) => ({
            type: "line",
            name: k.toUpperCase(),
            symbol: "none",
            data: a.map((b) => (b[k] == null ? null : +fmt(b[k]))),
            lineStyle: { width: 1.6 },
            color: colors[[1, 0, 2][i]],
          })),
          {
            name: "成交量（万股）",
            type: "bar",
            xAxisIndex: 1,
            yAxisIndex: 1,
            barWidth: "58%",
            data: a.map((x) => ({
              value: +fmt(x.volume / 1e4),
              itemStyle: {
                color: x.close >= x.open ? up : down,
                opacity: 0.78,
              },
            })),
          },
        ],
      }}
    />
  );
}
export function Paths({
  w,
  rows,
  n = 20,
}: Props & { rows: Security[]; n?: number }) {
  const bars = useBars(
    w.d.date,
    rows.map((x) => x.code),
  );
  const a =
    Object.values(bars)
      .find((b) => b.length >= n + 1)
      ?.slice(-n - 1) ?? [];
  if (!a.length)
    return (
      <div className="empty">
        {rows.length ? "暂无完整区间走势" : "请选择要对比的公司"}
      </div>
    );
  const lines = rows.map((s) => {
    const ps = bars[s.code]?.slice(-n - 1) || [];
    return {
      name: s.name,
      type: "line",
      symbol: "none",
      lineStyle: { width: 2.2 },
      data: a.map((t) => {
        const p = ps.find((b) => b.date === t.date);
        return p && ps.length === n + 1 && ps[0].date === a[0].date
          ? +fmt((p.close / ps[0].close - 1) * 100)
          : null;
      }),
    };
  });
  return (
    <Chart
      height={290}
      option={{
        legend,
        grid: { top: 50, bottom: 35, left: 56, right: 22 },
        xAxis: { ...xAxis(a.map((x) => x.date.slice(5))), boundaryGap: false },
        yAxis: {
          ...yAxis,
          axisLabel: { formatter: "{value}%", color: "#8491a7" },
        },
        series: lines,
      }}
    />
  );
}
function heatColor(v: number) {
  if (prefs.display.color === "绿涨红跌") v = -v;
  if (v === 0) return { color: "#edf0f6", label: { color: "#546581" } };
  const n = Math.abs(v);
  const k =
    n > 2 ? 0 : n > 1.4 ? 1 : n > 0.9 ? 2 : n > 0.5 ? 3 : n > 0.25 ? 4 : 5;
  return {
    color:
      v > 0
        ? ["#e94950", "#f55d5c", "#fc7772", "#fea49d", "#ffc2ba", "#ffe2dc"][k]
        : ["#0d9778", "#19aa8c", "#43b99e", "#74cdb5", "#b5e5d8", "#d7f1e9"][k],
    label: { color: k < 3 ? "#fff" : v > 0 ? "#91322a" : "#165c4d" },
  };
}
export function Heat({ w, relative }: { w: Props["w"]; relative: boolean }) {
  const el = useRef<HTMLDivElement>(null);
  const list = w.d.sectors
    .filter((s) => s.median != null && s.money > 0)
    .sort((a, b) => b.money - a.money)
    .slice(0, 16);
  useEffect(() => {
    const chart = ec.init(el.current!);
    const draw = () => {
      chart.resize();
      chart.setOption({
        animation: false,
        tooltip: {
          confine: true,
          formatter: ({ data: x }: any) =>
            x.full +
            "<br/>中位涨跌　" +
            signed(x.median) +
            "<br/>相对强度　" +
            signed(x.spread, 2, " pp") +
            "<br/>成交额　" +
            money(x.money),
        },
        series: [
          {
            type: "treemap",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            roam: false,
            nodeClick: false,
            breadcrumb: { show: false },
            squareRatio: 1.12,
            visibleMin: 0,
            itemStyle: {
              gapWidth: 4,
              borderWidth: 0,
              borderColor: "#fff",
              borderRadius: 6,
            },
            data: list.map((s) => {
              const v = relative ? s.spread : s.median,
                c = heatColor(v);
              return {
                ...s,
                value: s.money,
                itemStyle: { color: c.color },
                label: {
                  ...c.label,
                  fontSize: s.money < list[0].money * 0.08 ? 11 : 14,
                  padding: 0,
                  lineHeight: s.money < list[0].money * 0.08 ? 17 : 21,
                },
              };
            }),
            label: {
              show: true,
              fontSize: 14,
              fontWeight: 600,
              fontFamily: font,
              lineHeight: 22,
              formatter: (p: any) =>
                p.name +
                "\n" +
                signed(
                  relative ? p.data.spread : p.data.median,
                  2,
                  relative ? "pp" : "%",
                ),
            },
          },
        ],
      });
    };
    draw();
    chart.on("click", (p: any) => w.industryPage(p.data.id));
    const resize = new ResizeObserver(draw);
    resize.observe(el.current!);
    return () => {
      resize.disconnect();
      chart.dispose();
    };
  }, [w.d, relative]);
  return <div ref={el} className="heatplot" />;
}
