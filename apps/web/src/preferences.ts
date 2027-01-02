// 只保存个人偏好。模型配置和更新计划由本机服务管理。
export const factory = {
  research: {
    landing: "market",
    start: 0,
    period: 20,
    bars: 60,
    detail: "标准",
    follow: true,
  },
  rules: {
    trend: 10,
    momentum: 10,
    join: "交集",
    scope: "全市场排名",
    factor: false,
    weights: [30, 30, 20, 20],
  },
  alarms: {
    on: true,
    change: true,
    transfer: true,
    low: true,
    report: false,
    mode: "汇总提醒",
  },
  display: {
    color: "红涨绿跌",
    density: "标准",
    digits: 2,
    unit: "自动",
    code: true,
  },
};
export type Prefs = typeof factory;
const key = "qp-preferences-v1";
export const prefs: Prefs = {
  ...factory,
  ...(typeof localStorage === "undefined"
    ? {}
    : JSON.parse(localStorage.getItem(key) || "{}")),
};
export function savePrefs(p: Prefs) {
  localStorage.setItem(key, JSON.stringify(p));
  Object.assign(prefs, p);
}
export function money(value: number, display = prefs.display) {
  const wan =
    display.unit === "万元" || (display.unit === "自动" && value < 1e8);
  return (
    (value / (wan ? 1e4 : 1e8)).toLocaleString("zh-CN", {
      minimumFractionDigits: display.digits,
      maximumFractionDigits: display.digits,
    }) + (wan ? " 万元" : " 亿元")
  );
}
export const taskNames = {
  interpret: "问句理解",
  explain: "选股解读",
  stock: "个股研判",
};
export type Task = keyof typeof taskNames;
export type Provider = "deep" | "ali" | "open" | "custom";
export type Profile = {
  model: string;
  url: string;
  api: string;
  time: number;
  last4?: string;
};
export type AI = {
  source: "local" | "cloud";
  vendor: Provider;
  profiles: Record<Provider, Profile>;
  context: number;
  customTasks: boolean;
  routes: Record<Task, string>;
};
export type Feed = {
  source: "recent" | "history" | "demo";
  auto: boolean;
  time: string;
  reports: boolean;
  notices: boolean;
};
export type Config = { ai: AI; feed: Feed };
export function route(ai: AI, task: Task) {
  const pick = ai.customTasks ? ai.routes[task] : "default";
  const ref = pick === "default" ? ai.source : pick;
  if (ref === "local")
    return { name: "Qwen3-4B", vendor: null, model: "Qwen3-4B" };
  const [v] = ref.split(":");
  const vendor = ref === "cloud" ? ai.vendor : (v as Provider);
  const model =
    ref === "cloud" ? ai.profiles[vendor].model : ref.slice(v.length + 1);
  return { vendor, model, name: model };
}
