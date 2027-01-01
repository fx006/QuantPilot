"""下载公开财务报表摘要，独立于日线任务。保留每条记录随附的公告日。"""

from pathlib import Path
import time
import httpx
import pandas as pd
import duckdb

ROOT = Path(__file__).resolve().parents[1] / "data"
SOURCE = ROOT / "source" / "reports"
API = "https://datacenter-web.eastmoney.com/api/data/v1/get"
FIELDS = {
    "INCOME": ["TOTAL_OPERATE_INCOME", "PARENT_NETPROFIT"],
    "BALANCE": ["ACCOUNTS_RECE", "INVENTORY"],
    "CASHFLOW": ["NETCASH_OPERATE"],
}


def fetch(client, kind, period):
    columns = ["SECUCODE", "REPORT_DATE", "NOTICE_DATE", *FIELDS[kind]]
    params = dict(
        reportName="RPT_DMSK_FN_" + kind,
        columns=",".join(columns),
        filter=f"(REPORT_DATE='{period}')",
        source="WEB",
        client="WEB",
        pageSize=500,
        sortColumns="SECUCODE",
        sortTypes="1",
    )
    rows = []
    page = 1
    while True:
        response = client.get(API, params={**params, "pageNumber": page})
        response.raise_for_status()
        payload = response.json()
        result = payload.get("result")
        if not result:
            raise ValueError(payload.get("message", "未取得报表"))
        rows.extend(result["data"])
        if page >= result["pages"]:
            break
        page += 1
        time.sleep(0.16)
    df = pd.DataFrame(rows, columns=columns)
    if df.SECUCODE.duplicated().any() or len(df) != result["count"]:
        raise ValueError(f"{kind} {period} 分页结果不完整")
    df = df[df.SECUCODE.str.endswith((".SH", ".SZ"))].copy()
    df["code"] = df.SECUCODE.str[-2:].str.lower() + "." + df.SECUCODE.str[:6]
    df["period"] = df.REPORT_DATE.str[:10]
    df["published"] = df.NOTICE_DATE.str[:10]
    df["statement"] = kind
    return df[["code", "period", "published", "statement", *FIELDS[kind]]]


def collect():
    SOURCE.mkdir(parents=True, exist_ok=True)
    files = []
    with httpx.Client(timeout=25) as client:
        for period in [
            "2026-09-30",
            "2025-09-30",
            "2025-12-31",
            "2024-12-31",
            "2023-12-31",
            "2022-12-31",
            "2024-09-30",
        ]:
            for kind in FIELDS if period.endswith("09-30") else ["CASHFLOW"]:
                path = SOURCE / f"{kind}-{period}.csv"
                if not path.exists():
                    data = fetch(client, kind, period)
                    data.to_csv(path, index=False)
                    print(kind, period, len(data), flush=True)
                files.append(str(path))
    with duckdb.connect() as db:
        reports = db.read_csv(files, union_by_name=True, sample_size=-1)
        reports.write_parquet(str(ROOT / "reports.parquet"))


if __name__ == "__main__":
    collect()
