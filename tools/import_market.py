"""获取回放所需的沪深 A 股截面、行业和指数。已有日期不重复下载。"""

from pathlib import Path
import baostock as bs
import pandas as pd

ROOT = Path(__file__).resolve().parents[1] / "data"
CACHE = ROOT / "source"
START, END = "2025-12-11", "2025-12-19"


def read(result):
    rows = []
    while result.next():
        rows.append(result.get_row_data())
    if result.error_code != "0" or not rows:
        raise ValueError(f"{result.error_code}: {result.error_msg}, {len(rows)} rows")
    return pd.DataFrame(rows, columns=result.fields)


def pull(name, fn, *args):
    dest = CACHE / f"{name}.csv"
    if dest.exists():
        return pd.read_csv(dest)
    table = read(fn(*args))
    table.to_csv(dest, index=False)
    print(name, len(table), flush=True)
    return table


def download():
    CACHE.mkdir(parents=True, exist_ok=True)
    login = bs.login()
    if login.error_code != "0":
        raise ValueError(login.error_msg)
    try:
        cal = pull("calendar", bs.query_trade_dates, "2025-08-01", END)
        days = cal[cal.is_trading_day.astype(int).eq(1)].calendar_date.tolist()
        # 两个榜单均需足够的历史，额外保留前一周用于成员持续性。
        days = days[days.index(START) - 65 :]
        for d in reversed(days):
            pull(d, bs.query_daily_history_k_AStock, d)
        for d in ["2025-12-01", "2025-12-08", "2025-12-15"]:
            pull("industry-" + d, bs.query_stock_industry, "", d)
        for d in [START, "2025-12-12"]:
            pull("roster-" + d, bs.query_all_stock, d)
        fields = "date,code,open,high,low,close,preclose,volume,amount,pctChg"
        for code in ["sh.000001", "sz.399001", "sz.399006", "sh.000300"]:
            pull(code, bs.query_history_k_data_plus, code, fields, days[0], END)
    finally:
        bs.logout()


if __name__ == "__main__":
    download()
