"""将 BaoStock 日线、行业与指数整理成三个本地只读的 Parquet 文件。"""

from pathlib import Path
import duckdb
import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "data"
CACHE = DATA / "source"


def pack():
    db = duckdb.connect()
    files = sorted(CACHE.glob("20??-??-??.csv"))
    daily = db.read_csv([str(p) for p in files], sample_size=-1)
    # 沪深普通 A 股。689 开头的存托凭证单列在源文件中。
    daily.filter("regexp_matches(code, '^(sh[.](60|688)|sz[.](00|30))')").order(
        "date,code"
    ).write_parquet(str(DATA / "daily.parquet"))
    db.read_csv(str(CACHE / "industry-*.csv")).write_parquet(
        str(DATA / "industry.parquet")
    )
    db.read_csv([str(p) for p in CACHE.glob("s?.*.csv")]).write_parquet(
        str(DATA / "indexes.parquet")
    )
    roster = pd.concat(
        [pd.read_csv(f).assign(date=f.stem[7:]) for f in CACHE.glob("roster-*.csv")]
    )
    db.from_df(roster).write_parquet(str(DATA / "roster.parquet"))
    db.close()
    for d in ["2025-12-11", "2025-12-12"]:
        bars = pd.read_csv(CACHE / f"{d}.csv")
        names = pd.read_csv(CACHE / f"roster-{d}.csv")
        print(
            d,
            len(bars),
            "条日线，停牌",
            sum(bars.tradestatus == 0),
            "名册外代码",
            len(set(bars.code) - set(names.code)),
        )


if __name__ == "__main__":
    pack()
