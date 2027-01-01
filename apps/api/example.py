"""评审数据仅用于复现 0.1 交互案例，不与真实市场截面合并。"""

import json
from functools import lru_cache
from pathlib import Path
import random
from datetime import date, timedelta
import statistics as st

EXAMPLE = json.loads(Path(__file__).with_name("example.json").read_text())
DATES = ["2026-12-17", "2026-12-18"]
EXTRA = [
    ["悦风微芯", "电子", 31.20, 2.45, 4, 14, 123, 1, 29.46, 98.6],
    ["萤火网络", "通信", 45.64, 1.56, 5, 22, 82, 2, 21.1, 96.2],
    ["平野动力", "电力设备", 52.54, 3.4, 3, 4, 124, 3, 21.8, 94.3],
    ["元渡智造", "机械设备", 22.31, 0.91, 3, 5, 159, 5, 18.9, 92.2],
    ["升阳汽车", "汽车", 33.5, 0.85, 4, 11, 89, 8, 13.48, 90.6],
    ["北青光学", "电子", 24.8, -0.57, 4, 4, 72, 10, 9.51, 87.5],
    ["泰禾软件", "计算机", 27.6, 4.1, 4, 12, 178, 57, 26.34, 71.6],
    ["江松材料", "基础化工", 21.5, 1.4, 3, 22, 126, 58, 22.1, 69.2],
]
NAMES = EXAMPLE["list"] + EXTRA


def get_days():
    d = date.fromisoformat(DATES[-1])
    return sorted(
        str(d - timedelta(i)) for i in range(120) if (d - timedelta(i)).weekday() < 5
    )[-90:]


DAYS = get_days()


@lru_cache(None)
def bars(d, code):
    k = int(code[2:]) - 1
    _, _, p, r, *_, r20, _ = NAMES[k]
    rng = random.Random(334 + k)
    prices = [
        p * (0.74 + i * 0.002 + rng.uniform(-0.022, 0.022)) for i in range(len(DAYS))
    ]
    prices[-21] = p / (1 + r20 / 100)
    prices[-2:] = [round(p / (1 + r / 100), 2), p]
    if k == 0:
        prices[-60:] = EXAMPLE["prices"]
    elif k in range(1, 9):
        # 昨日收盘落在当时十日均线附近，今天可单独比较成交量条件。
        prices[-11:-2] = [
            prices[-2] * (t - (0.010 if k in (2, 5) else 0))
            for t in [0.98, 0.981, 0.984, 0.985, 0.987, 0.99, 0.993, 1.003, 1.022]
        ]
    items = []
    for i, v in enumerate(prices):
        o = prices[i - 1] * (1 + rng.uniform(-0.014, 0.014))
        volume = rng.randrange(40000, 120000) * 100
        if i == len(prices) - 1:
            volume = st.median(x["volume"] for x in items[-5:]) * NAMES[k][6] / 100
        row = dict(
            open=o,
            close=v,
            low=min(o, v) * 0.99,
            high=max(o, v) * 1.01,
            date=DAYS[i],
            volume=volume,
            amount=volume * v,
        )
        for w in [5, 10, 20]:
            row["ma" + str(w)] = st.mean(prices[max(0, i - w + 1) : i + 1])
        if DAYS[i] <= d:
            items.append(row)
    return items[-60:]


@lru_cache(None)
def day(d):
    old = d == DATES[0]
    ids = {s[0]: str(i) for i, s in enumerate(EXAMPLE["sectors"])}
    secs = []
    for j, (name, move, score, gaps, share) in enumerate(EXAMPLE["sectors"]):
        shift = -0.17 if old else 0
        n = 322 if not j else 130 + j * 4
        secs.append(
            dict(
                id=str(j),
                name=name,
                full=name,
                rank=j + 1,
                score=score,
                median=move + shift,
                spread=move + shift + 0.42,
                without=(1.81 if not j else move - 0.08) + shift,
                activity=1.32 - j * 0.03,
                up=(246 if old else 218) if not j else round(n * share / 100),
                count=n,
                size=n + 10,
                prevUp=246 if not j else round(n * (share - 3) / 100),
                prevCount=n,
                prevRank=2 if not j else j + 1,
                prevSpread=0.67 if not j else move + 0.18,
                wins=sum(gaps),
                money=(21 - j) * 1e10,
                gaps=[1.23, 0.94, -0.36, 0.67, 2.28]
                if not j
                else [
                    round(move + 0.42 if k == 4 else 0.7 if x else -0.33, 2)
                    for k, x in enumerate(gaps)
                ],
            )
        )
    stocks = []
    for k, (name, sector, p, r, w, lead, v, rank, r20, score) in enumerate(NAMES):
        code = f"QP{k + 1:03}"
        series = bars(d, code)
        bar = series[-1]
        if old:
            if k == 0:
                v = 84
            if k == 2:
                lead = 13.2
            if k == 8:
                v = 61
            if k < 9:
                r = -1.55 - 0.12 * k
        pull = k < 8 or old and k == 8
        x = bar["close"]
        stocks.append(
            dict(
                code=code,
                name=name,
                sector=ids[sector],
                board="主板",
                r1=r,
                **{
                    f"r{n}": 100 * (x / series[-n - 1]["close"] - 1)
                    for n in (3, 5, 10, 20, 30)
                },
                **{
                    f"amp{n}": 100
                    * (
                        max(b["high"] for b in series[-n:])
                        - min(b["low"] for b in series[-n:])
                    )
                    / series[-n - 1]["close"]
                    for n in (5, 10, 20, 30)
                },
                leader=lead,
                leaderRank=lead,
                leaderCount=100,
                volRatio=v,
                ordered=pull,
                score=score,
                trend=rank,
                localTrend={0: 2, 2: 4, 4: 6, 8: 5, 9: 1, 10: 3, 11: 7, 16: 8}.get(
                    k, 1 + sum(s[1] == sector and s[7] < rank for s in NAMES)
                ),
                sectorScore=secs[int(ids[sector])]["score"],
                activity=1.1,
                highRatio=0.96,
                excess=r20 - 5.2,
                wins=w,
                close=x,
                ma5=bar["ma5"],
                ma10=bar["ma10"],
                ma20=bar["ma20"],
                ma20past=x * 0.91,
                high20=x * 1.05,
                low20=x * 0.86,
                volume=bar["volume"],
                amount=bar["amount"],
                pe=[28.6, 23, 24.8, 29.5, 32.5][k % 5],
                pb=2.1 + 0.1 * k,
                stage="上行回调" if pull else "主升特征" if r > 1 else "震荡整理",
                revenueRank=[14, 1, 6, 9, 18, 19, 2, 5, 6, 1, 4][k] if k < 11 else 25,
                positive=k in [0, 2, 4],
                event={0: "交付", 1: "业绩快报", 3: "中标", 9: "签约"}.get(k),
                st=False,
                panic=False,
            )
        )
    for row in stocks:
        peers = [x for x in stocks if x["sector"] == row["sector"]]
        for n in (5, 10, 30):
            row[f"excess{n}"] = row[f"r{n}"] - st.median(x[f"r{n}"] for x in peers)
    for i, row in enumerate(sorted(stocks, key=lambda x: -x["r20"])):
        row["momentum"] = i + 1
        row["localMomentum"] = row["localR20"] = 1 + sum(
            z["sector"] == row["sector"] and z["r20"] > row["r20"] for z in stocks
        )
    ix = [
        dict(
            name=name,
            code=name,
            value=value,
            change=r,
            path=[
                100 + random.Random(i * j + 33).random() * 0.7 + r * i / 22
                for i in range(22)
            ],
        )
        for j, (name, value, r) in enumerate(
            [
                ("上证指数", 3872.51, -0.34),
                ("深证成指", 12638.24, 0.52),
                ("创业板指", 2816.72, 1.26),
                ("科创50", 1284.36, 1.83),
            ],
            1,
        )
    ]
    offsets = 1 if old else 0
    breadth = [
        dict(
            date=DAYS[-5 + i - offsets],
            up=n,
            count=5214,
            down=5214 - n - 146,
            median=-0.42,
        )
        for i, n in enumerate([2121, 2687, 1988, 2428, 1982])
    ]
    return dict(
        date=d,
        previous=DAYS[-2 - offsets],
        source="示例",
        classification="申万一级示意",
        sectors=secs,
        stocks=stocks,
        indices=ix,
        breadth=breadth,
    )
