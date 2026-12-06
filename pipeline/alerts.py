"""Detect moves worth telling a business owner about."""
from datetime import date, timedelta

from . import config
from .transform import pct_change, series


def detect(rows):
    """Return a list of alert dicts for the latest date in the data."""
    alerts = []
    for cur in config.CURRENCIES:
        s = series(rows, cur)
        if len(s) < 2:
            continue
        latest_day, latest = s[-1]
        move = pct_change(s, config.ALERT_WINDOW_DAYS)
        if move is not None and abs(move) >= config.ALERT_THRESHOLD_PCT:
            direction = "stronger" if move > 0 else "weaker"
            alerts.append({
                "date": latest_day, "currency": cur, "kind": "big_move", "change_pct": move,
                "message": (f"{cur} is {abs(move):.2f}% {direction} against INR over the last "
                            f"{config.ALERT_WINDOW_DAYS} trading days (now ₹{latest:.2f})."),
            })
        cutoff = (date.fromisoformat(latest_day) - timedelta(days=config.HIGH_LOW_WINDOW_DAYS)).isoformat()
        window = [v for d, v in s[:-1] if d >= cutoff]
        # need most of a year of history before calling something a 52-week high/low
        if len(window) >= 200:
            if latest > max(window):
                alerts.append({"date": latest_day, "currency": cur, "kind": "high", "change_pct": None,
                               "message": f"{cur}/INR hit a 52-week high: ₹{latest:.2f}."})
            elif latest < min(window):
                alerts.append({"date": latest_day, "currency": cur, "kind": "low", "change_pct": None,
                               "message": f"{cur}/INR hit a 52-week low: ₹{latest:.2f}."})
    return alerts
