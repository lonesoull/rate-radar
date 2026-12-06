"""Run the whole pipeline: extract -> transform -> load -> alerts -> dashboard data.

Usage:  python -m pipeline.run
"""
import sys
from datetime import date, datetime, timedelta, timezone

from . import alerts, config, extract, store, transform

FX_CSV = config.DATA / "fx_daily.csv"
INF_CSV = config.DATA / "inflation.csv"
ALERTS_JSON = config.DATA / "alerts.json"
DASH_JSON = config.DATA / "dashboard.json"
NEW_ALERTS_MD = config.DATA / "new_alerts.md"   # read by the GitHub Action to open an issue


def main():
    log = []
    # --- FX: incremental update (re-fetch the last 10 days to pick up any corrections)
    existing = store.read_csv(FX_CSV)
    if existing:
        last = max(r["date"] for r in existing)
        start = (date.fromisoformat(last) - timedelta(days=10)).isoformat()
    else:
        start = config.FX_START
    raw = extract.fetch_fx(start)
    clean, issues = transform.clean_fx(raw)
    fx = transform.merge_rows(existing, clean, key=lambda r: (r["date"], r["currency"]))
    store.write_csv(FX_CSV, fx, ["date", "currency", "inr_per_unit"])
    log.append(f"FX: fetched {len(raw)} raw rows since {start}; {len(clean)} clean; {len(fx)} stored")

    # --- Inflation: small dataset, refresh fully
    try:
        inflation = transform.clean_inflation(extract.fetch_inflation())
        store.write_csv(INF_CSV, inflation, ["year", "country", "inflation_pct"])
        log.append(f"Inflation: {len(inflation)} rows")
    except RuntimeError as exc:   # keep yesterday's file rather than failing the whole run
        inflation = store.read_csv(INF_CSV)
        issues.append(f"Inflation refresh failed, kept previous data: {exc}")

    # --- Quality + alerts
    quality = transform.quality_report(fx)
    quality["issues"] = issues
    new_alerts = alerts.detect(fx)
    history = store.read_json(ALERTS_JSON, [])
    seen = {(a["date"], a["currency"], a["kind"]) for a in history}
    fresh = [a for a in new_alerts if (a["date"], a["currency"], a["kind"]) not in seen]
    history = (fresh + history)[:100]
    store.write_json(ALERTS_JSON, history)
    if fresh:
        NEW_ALERTS_MD.write_text("\n".join(f"- {a['message']}" for a in fresh) + "\n")
    elif NEW_ALERTS_MD.exists():
        NEW_ALERTS_MD.unlink()

    # --- Dashboard data (one compact file the web page loads)
    summary = {}
    for cur in config.CURRENCIES:
        s = transform.series(fx, cur)
        summary[cur] = {"latest": s[-1][1], "date": s[-1][0],
                        "change_1d": transform.pct_change(s, 1), "change_5d": transform.pct_change(s, 5),
                        "change_30d": transform.pct_change(s, 21), "change_1y": transform.pct_change(s, 252)}
    store.write_json(DASH_JSON, {
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "currencies": config.CURRENCIES,
        "countries": config.COUNTRIES,
        "summary": summary,
        "fx": {cur: [[d, v] for d, v in transform.series(fx, cur)] for cur in config.CURRENCIES},
        "inflation": [[int(r["year"]), r["country"], float(r["inflation_pct"])] for r in inflation],
        "alerts": history[:20],
        "quality": quality,
        "rules": {"window_days": config.ALERT_WINDOW_DAYS, "threshold_pct": config.ALERT_THRESHOLD_PCT},
    })
    log.append(f"Alerts: {len(fresh)} new; quality flags: {len(quality['flags'])}; issues: {len(issues)}")
    print("\n".join(log))
    return 0


if __name__ == "__main__":
    sys.exit(main())
