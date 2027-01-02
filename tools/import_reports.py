"""从公告日增量同步东财财务摘要，逐版保留历史已披露数据。"""

from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import time

import duckdb
import httpx
import pandas as pd

ROOT = Path(__file__).resolve().parents[1] / "data"
SOURCE = ROOT / "source" / "reports"
API = "https://datacenter-web.eastmoney.com/api/data/v1/get"
FIELDS = {
    "INCOME": ["TOTAL_OPERATE_INCOME", "PARENT_NETPROFIT"],
    "BALANCE": ["ACCOUNTS_RECE", "INVENTORY"],
    "CASHFLOW": ["NETCASH_OPERATE"],
}
KEY = ["code", "period", "statement", "published"]


def page(client, kind, where, number=1, size=500):
    params = dict(
        reportName="RPT_DMSK_FN_" + kind,
        columns=",".join(["SECUCODE", "REPORT_DATE", "NOTICE_DATE", *FIELDS[kind]]),
        filter=where,
        source="WEB",
        client="WEB",
        pageSize=size,
        pageNumber=number,
        sortColumns="REPORT_DATE,SECUCODE",
        sortTypes="-1,1",
    )
    response = client.get(API, params=params)
    response.raise_for_status()
    payload = response.json()
    if payload.get("code") == 9201:
        return None  # 该公告区间没有披露
    if not payload.get("result"):
        raise ValueError(payload.get("message", "财报查询失败"))
    return payload["result"]


def fetch(client, kind, where):
    first = page(client, kind, where)
    if not first:
        return pd.DataFrame()
    rows = list(first["data"])
    for number in range(2, first["pages"] + 1):
        time.sleep(0.16)
        part = page(client, kind, where, number)
        if part:
            rows.extend(part["data"])
    df = pd.DataFrame(rows)
    if (
        len(rows) != first["count"]
        or df.duplicated(["SECUCODE", "REPORT_DATE", "NOTICE_DATE"]).any()
    ):
        raise ValueError(f"{kind} 财报分页不完整")
    df = df[df.SECUCODE.str.endswith((".SH", ".SZ"))].copy()
    df["code"] = df.SECUCODE.str[-2:].str.lower() + "." + df.SECUCODE.str[:6]
    df["period"] = df.REPORT_DATE.str[:10]
    df["published"] = df.NOTICE_DATE.str[:10]
    df["statement"] = kind
    return df[KEY + FIELDS[kind]].dropna(subset=["published"])


def refresh_kind(client, kind, old, today):
    """公告日覆盖当天，避免遗漏上一次检查后同日追加的记录。"""
    until = f"(NOTICE_DATE<='{today}')(REPORT_DATE<='{today}')"
    prior = old[old.statement == kind]
    periods = set(prior.period)
    if prior.empty:
        initial = page(client, kind, until, size=1)
        if not initial:
            return []
        newest = initial["data"][0]["REPORT_DATE"][:10]
        delta = fetch(client, kind, until + f"(REPORT_DATE='{newest}')")
    else:
        since = prior.published.max()
        delta = fetch(client, kind, until + f"(NOTICE_DATE>='{since}')")
    if delta.empty:
        return []
    parts = [delta]
    # 零星追溯修订也可能带来旧报告期的首条记录。新一期首次出现时，
    # 单独补取它的完整同比基数，不能用旧期已存在一行来判断覆盖。
    last = max(periods, default="")
    new_periods = {p for p in delta.period if p > last}
    need = {str(int(p[:4]) - 1) + p[4:] for p in new_periods}
    if not periods:
        # 首次建库保留前一年的历史回放所需的同比数据。
        need.add(str(int(newest[:4]) - 2) + newest[4:])
        if kind == "CASHFLOW":
            year = int(newest[:4]) - (not newest.endswith("-12-31"))
            need.update(f"{year - j}-12-31" for j in range(4))
    for period in sorted(need - new_periods):
        df = fetch(client, kind, until + f"(REPORT_DATE='{period}')")
        if not df.empty:
            parts.append(df)
    return parts


def collect(notify=print, today=None):
    today = today or str(datetime.now(ZoneInfo("Asia/Shanghai")).date())
    output = ROOT / "reports.parquet"
    ROOT.mkdir(parents=True, exist_ok=True)
    if output.exists():
        with duckdb.connect() as db:
            old = db.read_parquet(str(output)).df()
        for key in ["published", "period"]:
            old[key] = old[key].astype(str).str[:10]
    else:
        cached = [pd.read_csv(f) for f in SOURCE.glob("*.csv")]
        old = (
            pd.concat(cached, ignore_index=True)
            if cached
            else pd.DataFrame(columns=KEY)
        )
    updates = []
    with httpx.Client(timeout=25) as client:
        for kind, label in zip(FIELDS, ["利润表", "资产负债表", "现金流量表"]):
            notify("检查" + label + "新增披露")
            updates.extend(refresh_kind(client, kind, old, today))
    # 同一披露版已保存的值不被日后的供应商覆盖。修订有新的公告日。
    combined = pd.concat([old, *updates], ignore_index=True).drop_duplicates(
        KEY, keep="first"
    )
    added = len(combined) - len(old)
    if added or not output.exists():
        if combined.empty:
            raise ValueError("暂未取得财务摘要")
        for key in ["published", "period"]:
            combined[key] = pd.to_datetime(combined[key]).dt.date
        path = output.with_suffix(".tmp")
        with duckdb.connect() as db:
            db.from_df(combined).write_parquet(str(path))
        path.replace(output)
    return added


if __name__ == "__main__":
    print("财报新增版本", collect())
