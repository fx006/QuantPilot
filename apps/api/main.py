from functools import lru_cache
from fastapi import FastAPI, HTTPException
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from . import example, market

app = FastAPI(title="QuantPilot", version="0.2.0")
app.add_middleware(GZipMiddleware, minimum_size=2000, compresslevel=3)
history = lru_cache(1)(market.History)


@app.get("/api/dates")
def dates():
    ready = all(
        (market.DATA / (name + ".parquet")).exists()
        for name in ["daily", "industry", "indexes", "roster"]
    )
    return {"history": market.DATES if ready else [], "demo": example.DATES}


def source(d):
    if d in example.DATES:
        return example
    if d in dates()["history"]:
        return history()
    raise HTTPException(404, "未收录该交易日")


@app.get("/api/day/{d}")
def daily(d: str):
    return JSONResponse(source(d).day(d))


@app.get("/api/bars/{d}")
def bars(d: str, codes: str):
    data = source(d)
    selected = codes.split(",")
    known = {s["code"] for s in data.day(d)["stocks"]}
    if not set(selected) <= known:
        raise HTTPException(404, "该交易日未收录此证券")
    return {code: data.bars(d, code) for code in selected}


dist = market.DATA.parent / "apps" / "web" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
