"""盘后研究：公开日线按交易日对齐，横截面和个股图共享同一收盘序列。"""

from pathlib import Path
from functools import lru_cache
import json
import duckdb
import numpy as np
import pandas as pd
from .reports import financials

DATA = Path(__file__).resolve().parents[2] / "data"
WARMUP = 65
DATES = [
    "2025-12-11",
    "2025-12-12",
    "2025-12-15",
    "2025-12-16",
    "2025-12-17",
    "2025-12-18",
    "2025-12-19",
]
INDEX = {
    "sh.000001": "上证指数",
    "sz.399001": "深证成指",
    "sz.399006": "创业板指",
    "sh.000300": "沪深300",
}
SHORT = {
    "M73": "研发服务",
    "B09": "有色采选",
    "B06": "煤炭开采",
    "B07": "油气开采",
    "B08": "黑色采选",
    "C31": "钢铁冶炼",
    "C25": "燃料加工",
    "C23": "印刷复制",
    "C24": "文体用品",
    "C18": "纺织服饰",
    "C42": "资源回收",
    "E48": "土木工程",
    "D46": "供水",
    "D45": "燃气",
    "R87": "影视制作",
    "I63": "电信服务",
    "M74": "专业服务",
    "B11": "开采辅助",
    "L72": "商务服务",
    "C22": "造纸",
    "C13": "农副加工",
    "G58": "运输代理",
    "E50": "建筑装饰",
    "N78": "公共设施",
    "N77": "环境治理",
    "C39": "电子通信",
    "C38": "电气设备",
    "C35": "专用设备",
    "I65": "软件服务",
    "C26": "化学原料",
    "C36": "汽车制造",
    "C27": "医药制造",
    "C34": "通用设备",
    "C32": "有色金属",
    "J66": "银行",
    "J67": "资本市场",
    "D44": "电力热力",
    "C15": "酒饮料",
    "C37": "运输设备",
    "C33": "金属制品",
    "C40": "仪器仪表",
    "I64": "互联网",
    "C30": "非金属矿物",
    "C29": "橡塑制品",
    "K70": "房地产",
}


def percentile(s):
    n = s.count()
    return (s.rank(method="average") - 1) * (100 / (n - 1)) if n > 1 else s * np.nan


def rank_methods(rows, group=None, components=None):
    """行业分位原样赋给个股。后三项在当前比较池内重新计算。"""
    pool = rows.dropna(subset=["sectorScore", "excess", "highRatio", "activity", "r20"])

    def pct(c):
        if group:
            return pool.groupby(group)[c].transform(percentile)
        return percentile(pool[c])

    excess, high, activity = pct("excess"), pct("highRatio"), pct("activity")
    score = 0.3 * pool.sectorScore + 0.3 * excess + 0.2 * high + 0.2 * activity
    if components is not None:
        parts = pd.concat([pool.sectorScore, excess, high, activity], axis=1).dropna()
        components["localParts" if group else "parts"] = pd.Series(
            parts.values.tolist(), index=parts.index
        )

    def rank(series):
        ranked = series.groupby(pool[group]) if group else series
        return ranked.rank(ascending=False, method="first")

    return score, rank(score), rank(pool.r20.where(score.notna()))


def stages(close):
    """B1，前低和前高只看此前 20 日。序列按日期升序，列为证券。"""
    mean = lambda n: close.rolling(n).mean()
    a, b, c = mean(5), mean(10), mean(20)
    up, down = c > c.shift(5), c < c.shift(5)
    strong = ((close > c) & up).iloc[-11:-3].sum() >= 5
    weak = ((close < c) & down).iloc[-11:-3].sum() >= 5
    above = (close.iloc[-3:] > c.iloc[-3:]).all()
    broke = (close.iloc[-2:] < c.iloc[-2:]).all()
    last = close.iloc[-1]
    high, low = close.iloc[-21:-1].max(), close.iloc[-21:-1].min()
    signs = np.sign(close.iloc[-10:] - c.iloc[-10:]).replace(0, np.nan).ffill()
    crossings = ((signs * signs.shift(1)) < 0).sum()
    flat = abs(c.iloc[-1] / c.iloc[-6] - 1) <= 0.01
    a, b, c, up, down = [s.iloc[-1] for s in [a, b, c, up, down]]
    win5 = last > close.iloc[-6]
    rules = [
        ("资料不足", close.iloc[-60:].count() < 60),
        ("结构破坏", (last < low) | (strong & broke & down)),
        ("反转候选", weak & above & up & (a > b) & win5),
        (
            "主升特征",
            strong
            & above
            & (last >= a)
            & (a > b)
            & (b > c)
            & up
            & win5
            & (last > close.iloc[-21]),
        ),
        ("上行回调", strong & up & (last > c) & (last < a) & (last <= high)),
        ("弱势反弹", (last > close.iloc[-4]) & (last > a) & (last <= c)),
        ("修复观察", weak & (last > c)),
        ("启动候选", ~(strong | weak) & (last > high) & (last > c)),
        ("弱势延续", (last < c) & down & (a < b)),
        ("震荡整理", flat & (crossings >= 2)),
    ]
    return pd.Series(
        np.select([x for _, x in rules], [n for n, _ in rules], default="方向未明"),
        index=last.index,
    )


def records(frame):
    return json.loads(
        frame.replace([np.inf, -np.inf], np.nan).to_json(
            orient="records", double_precision=15, force_ascii=False
        )
    )


class History:
    def __init__(self, folder=DATA):
        con = duckdb.connect()
        read = lambda name: con.read_parquet(str(folder / f"{name}.parquet")).df()
        bars = read("daily").sort_values(["date", "code"])
        self.groups = read("industry").sort_values("updateDate")
        self.index = read("indexes").sort_values("date")
        self.roster = read("roster").sort_values("date")
        con.close()
        for t, col in [
            (bars, "date"),
            (self.groups, "updateDate"),
            (self.index, "date"),
        ]:
            t[col] = t[col].astype(str).str[:10]
        self.raw = bars.set_index(["date", "code"])
        self.px = {
            k: self.raw[k].unstack()
            for k in (
                "open",
                "high",
                "low",
                "close",
                "preclose",
                "volume",
                "amount",
                "tradestatus",
            )
        }
        self.days = list(self.px["close"].index)
        self.dates = self.days[WARMUP:]
        close = self.px["close"]
        # 逐日用当日除权参考价链接。向前复权以被查看的 T 日为锚，不引用未来因子。
        ratio = close / self.px["preclose"].replace(0, np.nan)
        self.r1 = (ratio - 1) * 100
        self.chain = ratio.fillna(1).cumprod().where(close.notna())
        self.r1 = self.r1.where(self.px["tradestatus"] == 1)
        self.ret = {
            n: (self.chain / self.chain.shift(n) - 1) * 100 for n in [3, 5, 10, 20, 30]
        }
        self.active = close.notna()

    @lru_cache(28)
    def members(self, d):
        info = (
            self.groups[self.groups.updateDate <= d]
            .drop_duplicates("code", keep="last")
            .set_index("code")
        )
        return info.reindex(self.px["close"].columns).where(self.active.loc[d], axis=0)

    def by_day(self, d):
        sub = self.r1.loc[d]
        return sub.groupby(self.members(d).industry), sub.median()

    @lru_cache(28)
    def strength(self, d):
        i = self.days.index(d)
        by = self.members(d).industry
        grouped, bench = self.by_day(d)
        base = grouped.median().to_frame("median")
        base["spread"] = base["median"] - bench
        base["size"] = by.value_counts()
        base["count"] = grouped.count()
        base["up"] = (self.r1.loc[d] > 0).groupby(by).sum()
        base["above"] = (self.r1.loc[d] > bench).groupby(by).sum() / base["count"]
        # 活跃度必须用同一批证券逐日求和，再取前 20 日中位数。
        money = self.px["amount"].iloc[i - 20 : i + 1]
        same = by.where(self.r1.loc[d].notna() & money.notna().all())
        totals = money.T.groupby(same).sum()
        base["money"] = totals.iloc[:, -1]
        base["activity"] = totals.iloc[:, -1] / totals.iloc[:, :-1].median(
            axis=1
        ).replace(0, np.nan)
        gaps = {}
        for key in self.days[i - 4 : i + 1]:
            g, m = self.by_day(key)
            gaps[key] = (
                g.median()
                .sub(m)
                .where((g.count() >= 10) & (g.count() >= g.size() * 0.9))
            )
        gaps = pd.DataFrame(gaps)
        base["wins"] = (gaps > 0).sum(axis=1).where(gaps.notna().all(axis=1))
        base["gaps"] = pd.Series(gaps.values.tolist(), index=gaps.index)
        valid = base[
            (base["count"] >= 10)
            & (base["count"] >= 0.9 * base["size"])
            & (
                same.value_counts().reindex(base.index, fill_value=0)
                >= 0.9 * base["size"]
            )
        ].dropna()
        composite = sum(
            percentile(valid[c]) * w
            for c, w in [
                ("spread", 0.35),
                ("above", 0.30),
                ("activity", 0.2),
                ("wins", 0.15),
            ]
        )
        base["score"] = percentile(composite)
        base["rank"] = base.score.rank(method="min", ascending=False)
        excluded = self.r1.loc[d].mask(
            self.px["amount"]
            .loc[d]
            .where(self.r1.loc[d].notna())
            .groupby(by)
            .rank(ascending=False, method="first")
            <= 3
        )
        base["without"] = excluded.groupby(by).median()
        return base

    @lru_cache(12)
    def day(self, d):
        i = self.days.index(d)
        prev = self.days[i - 1]
        s = self.strength(d).copy()
        before = self.strength(prev)
        for col in ["up", "count", "rank", "spread"]:
            s["prev" + col.title()] = before[col]
        s["id"] = s.index.str[:3]
        s["name"] = [
            SHORT.get(t[:3], t[3:].replace("制造业", "").rstrip("业")[:6])
            for t in s.index
        ]
        s["full"] = s.index
        price = self.chain.iloc[i - 59 : i + 1].copy()
        price *= self.px["close"].iloc[i] / price.iloc[-1]
        last = price.iloc[-1]
        group = self.members(d).industry
        m = self.raw.loc[d]
        q = pd.DataFrame(index=last.dropna().index)
        q["code"] = q.index
        names = (
            self.roster[self.roster.date <= d]
            .drop_duplicates("code", keep="last")
            .set_index("code")
            .code_name
        )
        q["name"] = (
            self.members(d)
            .code_name.fillna(names)
            .fillna(pd.Series(last.index, index=last.index))
        )
        q["factor"] = self.chain.loc[d]
        q["sector"] = group.str[:3]
        q["board"] = np.select(
            [q.index.str.startswith("sh.688"), q.index.str.startswith("sz.30")],
            ["科创板", "创业板"],
            default="主板",
        )
        q["close"] = m.close
        q["r1"] = self.r1.loc[d]
        q["st"] = m.isST.eq(1)
        for n in [3, 5, 10, 20, 30]:
            q[f"r{n}"] = self.ret[n].loc[d]
        q["pe"] = m.peTTM.replace(0, np.nan)
        q["pb"] = m.pbMRQ
        q["amount"] = m.amount
        q["volume"] = m.volume
        # 振幅以区间前收为分母，上下界和前收都在 T 日可比口径。
        scale = price.iloc[-30:] / self.px["close"].iloc[i - 29 : i + 1]
        highs = self.px["high"].iloc[i - 29 : i + 1] * scale
        lows = self.px["low"].iloc[i - 29 : i + 1] * scale
        for n in (5, 10, 20, 30):
            returns = q[f"r{n}"]
            peers = returns.where(q.r1.notna()).groupby(group).transform("median")
            q["excess" if n == 20 else f"excess{n}"] = returns - peers
            span = highs.tail(n).max(skipna=False) - lows.tail(n).min(skipna=False)
            q[f"amp{n}"] = 100 * span / price.iloc[-n - 1]
        q["highRatio"] = last / price.max()
        cash = self.px["amount"].iloc[i - 20 : i]
        q["activity"] = m.amount / cash.median(skipna=False).replace(0, np.nan)
        q["sectorScore"] = group.map(s.score)
        q["wins"] = group.map(s.wins)
        eligible = (price.count() == 60) & self.r1.loc[d].notna()
        active = q.loc[eligible.reindex(q.index)]
        q["score"], q["trend"], q["momentum"] = rank_methods(active, components=q)
        q["localScore"], q["localTrend"], q["localMomentum"] = rank_methods(
            active, "sector", q
        )
        q["localR20"] = (
            q.r20.where(q.r1.notna()).groupby(group).rank(ascending=False, method="min")
        )
        for n in [5, 10, 20]:
            q[f"ma{n}"] = price.iloc[-n:].mean(skipna=False)
        q["ma20past"] = price.iloc[-25:-5].mean(skipna=False)
        q["stage"] = stages(price)
        q["upDays"] = (
            (
                (price > price.rolling(20).mean())
                & (price.rolling(20).mean().diff(5) > 0)
            )
            .iloc[-11:-3]
            .sum()
        )
        q["downDays"] = (
            (
                (price < price.rolling(20).mean())
                & (price.rolling(20).mean().diff(5) < 0)
            )
            .iloc[-11:-3]
            .sum()
        )
        q.loc[q.r1.isna(), "stage"] = "资料不足"
        q["high20"] = price.iloc[-21:-1].max(skipna=False)
        q["low20"] = price.iloc[-21:-1].min(skipna=False)
        prior = price.iloc[:-1]
        q["ordered"] = (
            (prior.iloc[-5:].mean() > prior.iloc[-10:].mean())
            & (prior.iloc[-10:].mean() > prior.iloc[-20:].mean())
            & (prior.iloc[-20:].mean() > prior.iloc[-25:-5].mean())
        )
        q["ordered"] = q.ordered.where(prior.iloc[-25:].count() == 25)
        q["volRatio"] = (
            100
            * m.volume.where(q.r1.notna())
            / self.px["volume"].iloc[i - 5 : i].median(skipna=False).replace(0, np.nan)
        )
        yesterday = self.ret[5].loc[prev].where(self.r1.loc[prev].notna())
        peers = yesterday.groupby(self.members(prev).industry)
        # 采用最小并列名次，前 10% 含第 ceil(n×10%) 名。
        q["leaderRank"] = peers.rank(ascending=False, method="min")
        q["leaderCount"] = peers.transform("count")
        q["leader"] = 100 * q.leaderRank / q.leaderCount
        q["price5y"] = yesterday
        low = m.low
        q["panic"] = (
            (q.r5 <= -12)
            & (low <= m.preclose * 0.94)
            & (m.close >= low * 1.02)
            & (m.close <= m.preclose * 0.97)
            & (q.volRatio >= 150)
        )
        indices = []
        for code, name in INDEX.items():
            line = self.index[(self.index.code == code) & (self.index.date <= d)].tail(
                21
            )
            if len(line) and line.date.iat[-1] == d:
                indices.append(
                    dict(
                        name=name,
                        code=code,
                        value=float(line.close.iat[-1]),
                        change=float(line.pctChg.iat[-1]),
                        path=line.close.tolist(),
                    )
                )
        breadth = []
        for day in self.days[i - 4 : i + 1]:
            r = self.r1.loc[day].dropna()
            breadth.append(
                dict(
                    date=day,
                    count=len(r),
                    up=int((r > 0).sum()),
                    down=int((r < 0).sum()),
                    median=float(r.median()),
                )
            )
        return dict(
            date=d,
            previous=prev,
            source="BaoStock",
            classification=self.members(d).updateDate.max(),
            indices=indices,
            breadth=breadth,
            sectors=records(s.sort_values("rank")),
            finance=financials(d, q),
            stocks=records(q),
        )

    @lru_cache(36)
    def outcomes(self, start, n):
        """固定研究日行业成员，以可比收盘计算区间涨跌，停牌终点单列。"""
        i = self.days.index(start)
        end = self.days[i + n]
        window = self.chain.iloc[i : i + n + 1]
        valid = (
            window.notna().all() & self.r1.loc[start].notna() & self.r1.loc[end].notna()
        )
        change = 100 * (window.iloc[-1] / window.iloc[0] - 1).where(valid)
        change = change.mask(change.abs() < 1e-8, 0)
        peers = change.groupby(self.members(start).industry).transform("median")
        return change, peers

    def forward(self, start, codes, through):
        i = self.days.index(start)
        result = {}
        for n in [1, 3, 5]:
            if i + n > self.days.index(through):
                continue
            change, peers = self.outcomes(start, n)
            result[n] = dict(
                date=self.days[i + n],
                rows={
                    code: [
                        float(change[code]),
                        None if pd.isna(peers[code]) else float(peers[code]),
                    ]
                    for code in codes
                    if code in change and pd.notna(change[code])
                },
            )
        return result

    def review(self, start, code, through):
        """情景只需单股后续收盘与阶段，避免为五天各跑一次全池排名。"""
        first = self.days.index(start) + 1
        result = []
        for i in range(first, min(first + 5, self.days.index(through) + 1)):
            d = self.days[i]
            change = self.r1.at[d, code]
            if pd.isna(change):
                result.append(dict(date=d, r1=None))
                continue
            path = self.chain[[code]].iloc[i - 59 : i + 1]
            close = float(self.px["close"].at[d, code])
            stage = stages(path * (close / path.iloc[-1])).iat[0]
            result.append(
                dict(
                    date=d,
                    close=close,
                    r1=float(change),
                    factor=round(float(path.iat[-1, 0]), 15),
                    stage=stage,
                )
            )
        return result

    def bars(self, d, code):
        i = self.days.index(d)
        window = self.chain[code].iloc[max(0, i - 79) : i + 1]
        adj = window * self.px["close"][code].at[d] / window.iloc[-1]
        out = (
            self.raw.xs(code, level="code")
            .reindex(window.index)[["open", "close", "low", "high", "volume", "amount"]]
            .copy()
        )
        for col in ["open", "low", "high", "close"]:
            out[col] = out[col] * adj / self.px["close"][code].reindex(window.index)
        out["date"] = out.index
        for n in [5, 10, 20]:
            out[f"ma{n}"] = adj.rolling(n).mean()
        return records(out.dropna(subset=["close"]).tail(60))
