"""Tests for the pure (no-network) parts of the pipeline.  Run:  python -m unittest -v"""
import unittest
from datetime import date, timedelta

from pipeline import alerts, transform


def make_rows(cur, values, start="2025-01-01"):
    d0 = date.fromisoformat(start)
    return [{"date": (d0 + timedelta(days=i)).isoformat(), "currency": cur, "inr_per_unit": v}
            for i, v in enumerate(values)]


class CleanFx(unittest.TestCase):
    def test_inverts_rate(self):
        rows, issues = transform.clean_fx([{"date": "2026-01-02", "currency": "USD", "per_inr": 0.01}])
        self.assertEqual(rows[0]["inr_per_unit"], 100.0)
        self.assertEqual(issues, [])

    def test_drops_bad_values(self):
        raw = [
            {"date": "d", "currency": "USD", "per_inr": None},
            {"date": "d", "currency": "USD", "per_inr": -1},
            {"date": "d", "currency": "XYZ", "per_inr": 0.01},
            {"date": "d", "currency": "USD", "per_inr": 1.0},   # 1 INR = 1 USD is implausible
        ]
        rows, issues = transform.clean_fx(raw)
        self.assertEqual(rows, [])
        self.assertEqual(len(issues), 4)


class Merge(unittest.TestCase):
    def test_new_rows_win_and_sorted(self):
        old = [{"date": "2026-01-02", "currency": "USD", "inr_per_unit": 1},
               {"date": "2026-01-01", "currency": "USD", "inr_per_unit": 1}]
        new = [{"date": "2026-01-02", "currency": "USD", "inr_per_unit": 2}]
        out = transform.merge_rows(old, new, key=lambda r: (r["date"], r["currency"]))
        self.assertEqual([r["date"] for r in out], ["2026-01-01", "2026-01-02"])
        self.assertEqual(out[1]["inr_per_unit"], 2)


class Quality(unittest.TestCase):
    def test_flags_big_jump(self):
        rows = make_rows("USD", [90, 90.1, 99])
        self.assertEqual(len(transform.quality_report(rows)["flags"]), 1)


class Alerts(unittest.TestCase):
    def test_big_move(self):
        rows = make_rows("USD", [90] * 10 + [92])
        kinds = [a["kind"] for a in alerts.detect(rows)]
        self.assertIn("big_move", kinds)

    def test_no_alert_when_flat(self):
        rows = make_rows("USD", [90] * 300)
        self.assertEqual(alerts.detect(rows), [])

    def test_52_week_high(self):
        rows = make_rows("USD", [90] * 300 + [90.5])
        self.assertIn("high", [a["kind"] for a in alerts.detect(rows)])


class Inflation(unittest.TestCase):
    def test_skips_missing(self):
        raw = [{"year": "2024", "country": "IND", "value": 4.953},
               {"year": "2025", "country": "IND", "value": None}]
        self.assertEqual(transform.clean_inflation(raw),
                         [{"year": 2024, "country": "IND", "inflation_pct": 4.95}])


if __name__ == "__main__":
    unittest.main()
