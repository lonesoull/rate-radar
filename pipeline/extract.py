"""EXTRACT: download raw data from the public APIs."""
import json
import time
import urllib.request

from . import config

UA = {"User-Agent": "rate-radar-pipeline/1.0"}


def get_json(url, retries=3):
    """GET a URL and parse JSON, retrying on temporary failures."""
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.load(resp)
        except Exception as exc:  # network errors, timeouts, bad JSON
            if attempt == retries:
                raise RuntimeError(f"Failed to fetch {url}: {exc}") from exc
            time.sleep(2 * attempt)


def fetch_fx(start_date):
    """Return raw rows (date, currency, rate) = how many units of `currency` one INR buys.

    Frankfurter serves European Central Bank reference rates for working days.
    """
    symbols = ",".join(config.CURRENCIES)
    url = f"{config.FX_API}/{start_date}..?base=INR&symbols={symbols}"
    payload = get_json(url)
    rows = []
    for day, rates in payload.get("rates", {}).items():
        for cur, value in rates.items():
            rows.append({"date": day, "currency": cur, "per_inr": value})
    return rows


def fetch_inflation():
    """Return raw rows (year, country, value) of annual CPI inflation from the World Bank."""
    codes = ";".join(config.COUNTRIES)
    url = (f"{config.WB_API}/country/{codes}/indicator/{config.WB_INDICATOR}"
           f"?format=json&per_page=500&date={config.INFLATION_FIRST_YEAR}:2100")
    payload = get_json(url)
    if not isinstance(payload, list) or len(payload) < 2 or payload[1] is None:
        raise RuntimeError(f"Unexpected World Bank response: {str(payload)[:200]}")
    return [{"year": r["date"], "country": r["countryiso3code"], "value": r["value"]} for r in payload[1]]
