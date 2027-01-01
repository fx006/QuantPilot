"""将 BaoStock 日线、行业、指数及名册整理成本机行情快照。"""

from pathlib import Path
from tempfile import TemporaryDirectory
import duckdb
import pandas as pd

DATA = Path(__file__).resolve().parents[1] / "data"
CACHE = DATA / "source"
FILES = ("daily", "industry", "indexes", "roster")


def pack(cache=CACHE, target=DATA, dates=None):
    files = (
        [cache / f"{d}.csv" for d in dates]
        if dates
        else sorted(cache.glob("20??-??-??.csv"))
    )
    target.mkdir(parents=True, exist_ok=True)
    # 所有输入就绪后才替换，避免采集中断时打开半份结果。
    with TemporaryDirectory(dir=target) as tmp, duckdb.connect() as db:
        daily = db.read_csv([str(p) for p in files], sample_size=-1)
        daily.filter("regexp_matches(code, '^(sh[.](60|688)|sz[.](00|30))')").order(
            "date,code"
        ).write_parquet(tmp + "/daily.parquet")
        db.read_csv(str(cache / "industry-*.csv")).distinct().write_parquet(
            tmp + "/industry.parquet"
        )
        db.read_csv([str(p) for p in cache.glob("s?.*.csv")]).write_parquet(
            tmp + "/indexes.parquet"
        )
        roster = pd.concat(
            [pd.read_csv(f).assign(date=f.stem[7:]) for f in cache.glob("roster-*.csv")]
        )
        db.from_df(roster).write_parquet(tmp + "/roster.parquet")
        for name in FILES:
            path = Path(tmp) / f"{name}.parquet"
            path.replace(target / path.name)


if __name__ == "__main__":
    pack()
