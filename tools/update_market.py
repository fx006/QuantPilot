"""盘后增量更新。python -m tools.update_market 可独立运行。"""

from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
import baostock as bs
import pandas as pd

from .import_market import read
from .prepare import DATA, CACHE, pack
from apps.api.market import INDEX, WARMUP

RECENT = DATA / "recent"
RAW = CACHE / "recent"
SHANGHAI = ZoneInfo("Asia/Shanghai")
INDEX_FIELDS = "date,code,open,high,low,close,preclose,volume,amount,pctChg"


def trading_window(calendar, first):
    trading = calendar.loc[
        calendar.is_trading_day.astype(int) == 1, "calendar_date"
    ].tolist()
    days = [d for d in trading if not first or d >= first]
    return days if first else days[-(WARMUP + 9) :]


def save(path: Path, df):
    temp = path.with_suffix(".tmp")
    df.to_csv(temp, index=False)
    temp.replace(path)


def update(last="", notify=print):
    RAW.mkdir(parents=True, exist_ok=True)
    now = datetime.now(SHANGHAI)
    end = now.date() if now.hour >= 15 else now.date() - timedelta(days=1)
    existing = sorted(RAW.glob("20??-??-??.csv"))
    # 首次取九个可用截面，另外保留指标预热期。其后从最近发布日补到最新。
    first = existing[0].stem if len(existing) >= WARMUP + 9 else ""
    since = first or str(end - timedelta(days=180))
    notify("核对交易日历")
    login = bs.login()
    if login.error_code != "0":
        raise RuntimeError(login.error_msg)
    try:
        cal = read(bs.query_trade_dates(since, str(end)))
        days = trading_window(cal, first)
        if len(days) <= WARMUP:
            raise ValueError("可用交易日不足，暂不改变现有日期")
        latest = days[-1]
        if latest <= last:
            return last
        todo = [d for d in days if not (RAW / f"{d}.csv").exists()]
        for n, d in enumerate(reversed(todo), 1):
            notify(f"补充日线 {d} · {n}/{len(todo)}")
            frame = read(bs.query_daily_history_k_AStock(d))
            if not frame.date.eq(d).all() or not frame.code.is_unique:
                raise ValueError(f"日线日期或证券重复，请核对 {d}")
            save(RAW / f"{d}.csv", frame)

        # 按周查询证监会分类。历史计算仍以来源返回的 updateDate 为准。
        weekly = {}
        for day in days[WARMUP - 5 :]:
            dt = date.fromisoformat(day)
            weekly[str(dt - timedelta(days=dt.weekday()))] = day
        for monday, asof in weekly.items():
            path = RAW / f"industry-{monday}.csv"
            if path.exists():
                continue
            notify(f"核对行业成员 {asof}")
            group = read(bs.query_stock_industry("", asof))
            if group.updateDate.max() > asof:
                raise ValueError("行业资料晚于研究日")
            save(path, group)

        notify("更新证券名册和指数")
        roster = read(bs.query_all_stock(latest))
        bars = pd.read_csv(RAW / f"{latest}.csv")
        ordinary = roster.code.str.match(r"^(sh[.](60|688)|sz[.](00|30))")
        active = roster.loc[ordinary & roster.tradeStatus.astype(str).eq("1"), "code"]
        if not set(active) <= set(bars.code) or not set(bars.code) <= set(roster.code):
            raise ValueError(f"{latest} 日线与名册不齐，保留上次行情")
        save(RAW / f"roster-{latest}.csv", roster)
        for code in INDEX:
            path = RAW / f"{code}.csv"
            old = pd.read_csv(path) if path.exists() else pd.DataFrame()
            needed = [d for d in days if old.empty or d > old.date.max()]
            if not needed:
                continue
            line = read(
                bs.query_history_k_data_plus(code, INDEX_FIELDS, needed[0], latest)
            )
            if line.date.max() != latest:
                raise ValueError(f"{code} 尚未更新至 {latest}")
            save(path, pd.concat([old, line], ignore_index=True))
    finally:
        bs.logout()
    notify(f"整理 {latest} 研究数据")
    pack(RAW, RECENT, days)
    return latest


if __name__ == "__main__":
    print("盘后数据截至", update())
