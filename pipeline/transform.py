"""TRANSFORM: clean, validate and merge data. Pure functions (no network), so they are easy to test."""
from . import config


def clean_fx(raw_rows):
    """Turn raw API rows into clean rows: inr_per_unit (e.g. 1 USD = 92.98 INR).

    Drops rows that are missing, non-positive, unknown currencies or outside a plausible range.
    Returns (clean_rows, issues).
    """
    clean, issues = [], []
    for r in raw_rows:
        cur, day, v = r.get("currency"), r.get("date"), r.get("per_inr")
        if cur not in config.CURRENCIES:
            issues.append(f"{day}: unknown currency {cur!r} dropped")
            continue
        if not isinstance(v, (int, float)) or v <= 0:
            issues.append(f"{day} {cur}: invalid value {v!r} dropped")
            continue
        inr = round(1 / v, 4)
        lo, hi = config.PLAUSIBLE_RANGE[cur]
        if not lo <= inr <= hi:
            issues.append(f"{day} {cur}: {inr} outside plausible range {lo}-{hi}, dropped")
            continue
        clean.append({"date": day, "currency": cur, "inr_per_unit": inr})
    return clean, issues


def merge_rows(existing, new, key):
    """Merge new rows into existing ones. New rows win on the same key; output is sorted."""
    merged = {key(r): r for r in existing}
    for r in new:
        merged[key(r)] = r
    return [merged[k] for k in sorted(merged)]


def series(rows, currency):
    """[(date, value), ...] for one currency, oldest first."""
    return [(r["date"], float(r["inr_per_unit"])) for r in rows if r["currency"] == currency]


def quality_report(rows):
    """Check the stored history: big one-day jumps and per-currency counts."""
    report = {"rows": len(rows), "flags": [], "per_currency": {}}
    for cur in config.CURRENCIES:
        s = series(rows, cur)
        report["per_currency"][cur] = {"rows": len(s), "first": s[0][0] if s else None, "last": s[-1][0] if s else None}
        for (d0, v0), (d1, v1) in zip(s, s[1:]):
            move = (v1 - v0) / v0 * 100
            if abs(move) > config.MAX_DAILY_MOVE_PCT:
                report["flags"].append(f"{cur} moved {move:+.2f}% on {d1} (from {d0}); please check")
    return report


def clean_inflation(raw_rows):
    """Keep rows with a value; rename the country to a display name; round to 2 decimals."""
    out = []
    for r in raw_rows:
        if r["value"] is None or r["country"] not in config.COUNTRIES:
            continue
        out.append({"year": int(r["year"]), "country": r["country"], "inflation_pct": round(float(r["value"]), 2)})
    return sorted(out, key=lambda r: (r["year"], r["country"]))


def pct_change(s, days_back):
    """Percentage change from `days_back` observations ago to the latest one."""
    if len(s) <= days_back:
        return None
    old, new = s[-1 - days_back][1], s[-1][1]
    return round((new - old) / old * 100, 2)
