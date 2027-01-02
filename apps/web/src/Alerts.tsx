import { useState, useEffect } from "react";
import { Work, getDay } from "./common";
import { Prefs, prefs } from "./preferences";
import {
  Security,
  results,
  observeLine,
  difference,
  transfers,
  retainedReason,
} from "./research";

type Alarm = { id: string; name: string; text: string };
export function Alerts({
  w,
  options = prefs.alarms,
  preview = false,
}: {
  w: Work;
  options?: Prefs["alarms"];
  preview?: boolean;
}) {
  const [lines, set] = useState<Alarm[]>([]),
    [more, expand] = useState(false);
  const [issue, warn] = useState("");
  const { d, previous: prior } = w;
  useEffect(() => {
    let live = true;
    set([]);
    warn("");
    if (!prior || !options.on) return;
    async function load() {
      const out: Alarm[] = [];
      const detailed = options.mode === "逐条提醒";
      for (const item of w.personal.filter((i) => i.date < d.date)) {
        const msgs: string[] = [];
        const q = item.query;
        if (q && (options.transfer || options.change)) {
          const before = results(prior!, q).rows;
          const diff = difference(before, results(d, q).rows);
          const first = new Map(before.map((x) => [x.code, x]));
          const changed = transfers(first, diff.kept, q);
          if (options.change && (diff.added.length || diff.removed.length)) {
            if (!detailed)
              msgs.push(
                "新进 " +
                  diff.added.length +
                  " 只，移出 " +
                  diff.removed.length +
                  " 只，留存 " +
                  diff.kept.length +
                  " 只。",
              );
            else {
              for (const s of diff.added) msgs.push("新进 " + s.name);
              for (const s of diff.removed) msgs.push("移出 " + s.name);
            }
          }
          if (options.transfer && changed.length) {
            if (!detailed)
              msgs.push("留存中 " + changed.length + " 只入选理由变化。");
            else
              for (const s of changed)
                msgs.push(
                  s.name + " · " + retainedReason(first.get(s.code)!, s, q),
                );
          }
        }
        if (item.ids && options.report) {
          const prev = new Map(prior!.stocks.map((s) => [s.code, s.filing]));
          for (const code of item.ids) {
            const s = w.map.get(code);
            if (
              s?.filing &&
              prev.has(code) &&
              s.filing > (prev.get(code) ?? "")
            )
              msgs.push(s.name + " 新披露 " + s.filing + " 财报。");
          }
        }
        if (
          options.low &&
          item.watch &&
          item.ids &&
          w.options.indexOf(d.date) - w.options.indexOf(item.date) <= 5
        ) {
          const code = item.ids[0],
            base = (await getDay(item.date)).stocks.find(
              (s) => s.code === code,
            );
          const res = await fetch(
            "/api/review/" + item.date + "/" + code + "?through=" + d.date,
          );
          if (base && res.ok) {
            const series = (await res.json()) as (Security & {
              date: string;
            })[];
            let below = base.close <= item.watch.low,
              high = base.close > item.watch.high,
              pulled = false;
            for (const step of series) {
              const x = observeLine(base, step, item.watch);
              if (!x) continue;
              const fall = high && (!x.above || x.label === "突破后回落");
              const event =
                x.broken && !below
                  ? "首次失守下沿"
                  : fall && !pulled
                    ? "突破后回落"
                    : x.above && !high
                      ? "突破上沿"
                      : "";
              if (step.date === d.date && event)
                msgs.push(base.name + " · " + event + "，" + x.distance);
              below ||= x.broken;
              high ||= x.above;
              pulled ||= fall;
            }
          }
        }
        if (msgs.length)
          for (const text of detailed ? msgs : [msgs.join(" ")])
            out.push({ id: item.id, name: item.name, text });
      }
      if (live) set(out);
    }
    load().catch(() => live && warn("未能读取跟踪数据。"));
    return () => {
      live = false;
    };
  }, [d, prior, w.saved, options]);
  if (!options.on) return <p className="note">已暂停站内提醒。</p>;
  return (
    <div className="col gap10">
      <p className="note">
        {d.date} · {options.mode}　
        {issue || (!lines.length ? "当前没有符合提醒条件的变化。" : "")}
      </p>
      {lines.slice(0, more ? undefined : 5).map((line, i) => (
        <button
          className="paper alarmLine"
          disabled={preview}
          key={i}
          onClick={() => {
            w.setSavedId(line.id);
            w.go("track");
          }}
        >
          <b>{line.name}</b>　{line.text}
        </button>
      ))}
      {lines.length > 5 && (
        <button className="link" onClick={() => expand(!more)}>
          {more ? "收起" : "查看全部 " + lines.length + " 条"}
        </button>
      )}
    </div>
  );
}
