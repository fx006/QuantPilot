"""报表摘要按来源披露日筛选。只有日期的记录从次日起可见。"""

from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path

import duckdb
import httpx
import pandas as pd

PATH = Path(__file__).resolve().parents[2] / "data" / "reports.parquet"
COLUMNS = {
    "TOTAL_OPERATE_INCOME": "revenue",
    "PARENT_NETPROFIT": "profit",
    "NETCASH_OPERATE": "cash",
    "ACCOUNTS_RECE": "receivables",
    "INVENTORY": "inventory",
}


@lru_cache(1)
def _load(modified):
    with duckdb.connect() as db:
        df = db.read_parquet(str(PATH)).df().rename(columns=COLUMNS)
    for key in ["published", "period"]:
        df[key] = df[key].dt.strftime("%Y-%m-%d")
    return df.sort_values("published", kind="stable")


def available(d):
    if not PATH.exists():
        return None
    raw = _load(PATH.stat().st_mtime_ns)
    visible = raw[(raw.published < d) & (raw.period < d)]
    return visible.drop_duplicates(["code", "statement", "period"], keep="last")


def periods(d):
    # 全池统一报告期，用于横截面选股和多股比较。
    df = available(d)
    if df is None or df.empty:
        return None
    current = df.loc[df.statement == "INCOME", "period"].max()
    annual = df.loc[
        (df.statement == "CASHFLOW") & df.period.str.endswith("-12-31"), "period"
    ].max()
    if not isinstance(current, str) or not isinstance(annual, str):
        return None
    return dict(
        period=current,
        previous=str(int(current[:4]) - 1) + current[4:],
        years=list(range(int(annual[:4]) - 2, int(annual[:4]) + 1)),
    )


def financials(d, stocks):
    info = periods(d)
    if not info:
        return None
    df = available(d)
    flows = df[df.statement == "CASHFLOW"].pivot(
        index="code", columns="period", values="cash"
    )
    annual = flows.reindex(
        index=stocks.index, columns=[f"{year}-12-31" for year in info["years"]]
    )
    stocks["positive"] = annual.gt(0).all(axis=1).where(annual.notna().all(axis=1))
    stocks["annualCash"] = annual.iloc[:, -1] / 1e8
    income = df[df.statement == "INCOME"].set_index("code")
    cur = income[income.period == info["period"]].reindex(stocks.index)
    stocks["filing"] = income.groupby(level=0).period.max().reindex(stocks.index)
    before = income[income.period == info["previous"]].profit.reindex(stocks.index)
    ranked = cur.revenue.groupby(stocks.sector)
    stocks["revenueRank"] = ranked.rank(method="min", ascending=False, pct=True) * 100
    stocks["revenueCount"] = ranked.transform("count")
    stocks["revenue"] = cur.revenue / 1e8
    stocks["profitGrowth"] = 100 * (cur.profit / before.where(before > 0) - 1)
    stocks["cashRatio"] = flows.reindex(
        index=stocks.index, columns=[info["period"]]
    ).iloc[:, 0] / cur.profit.where(cur.profit > 0)
    info["coverage"] = int(stocks.positive.notna().sum())
    return info


def detail(d, code):
    info = periods(d)
    if not info:
        return None
    df = available(d)
    rows = df[df.code == code]
    # 披露季内公司进度不同，个股页保留该公司已经公布的最近一期。
    available_periods = rows.loc[rows.period <= info["period"], "period"]
    if not available_periods.empty:
        current = available_periods.max()
        info["period"] = current
        info["previous"] = str(int(current[:4]) - 1) + current[4:]

    def values(period):
        period_rows = rows[rows.period == period]
        data = {field: None for field in COLUMNS.values()}
        published = {}
        for _, row in period_rows.iterrows():
            for k in data:
                if pd.notna(row[k]):
                    data[k] = float(row[k]) / 1e8
            published[row.statement] = row.published
        return dict(**data, published=published)

    return dict(
        **info,
        current=values(info["period"]),
        prior=values(info["previous"]),
        annual=[values(f"{year}-12-31")["cash"] for year in info["years"]],
        annualPublished=[
            values(f"{year}-12-31")["published"].get("CASHFLOW")
            for year in info["years"]
        ],
    )


@lru_cache(128)
def notices(d, code):
    # 仅按指定证券和已发生的日期查公告，不发送个人问题、名单或偏好。
    stock = code.split(".")[1]
    end = date.fromisoformat(d)
    params = {
        "ann_type": "A",
        "stock_list": stock,
        "page_index": 1,
        "page_size": 100,
        "begin_time": str(end - timedelta(days=110)),
        "end_time": d,
    }
    result = httpx.get(
        "https://np-anotice-stock.eastmoney.com/api/security/ann",
        params=params,
        timeout=8,
    )
    result.raise_for_status()
    data = result.json()["data"]
    items = []
    for row in data["list"]:
        if stock not in [subject["stock_code"] for subject in row["codes"]]:
            continue
        stamp = (row.get("display_time") or "")[:19]
        date_only = len(stamp) <= 10
        if date_only:
            stamp = (stamp or row["notice_date"])[:10] + " 23:59:59"
        if stamp > d + " 15:00:00":
            continue
        items.append(
            dict(
                time=stamp,
                dateOnly=date_only,
                title=row["title"],
                url=f"https://data.eastmoney.com/notices/detail/{stock}/{row['art_code']}.html",
            )
        )
    return sorted(items, key=lambda t: t["time"], reverse=True)
