"""Settings for the Rate Radar pipeline. Change values here, not in the code."""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"

# Currencies tracked against the Indian rupee (INR)
CURRENCIES = ["USD", "GBP", "AUD", "EUR"]
# Countries for the inflation chart (World Bank ISO3 codes -> display name)
COUNTRIES = {"USA": "United States", "GBR": "United Kingdom", "AUS": "Australia", "IND": "India"}

FX_START = "2021-01-01"          # first-run backfill start date
INFLATION_FIRST_YEAR = 2010

FX_API = "https://api.frankfurter.dev/v1"
WB_API = "https://api.worldbank.org/v2"
WB_INDICATOR = "FP.CPI.TOTL.ZG"  # Inflation, consumer prices (annual %)

# Alert rules
ALERT_WINDOW_DAYS = 5            # compare with N trading days ago
ALERT_THRESHOLD_PCT = 1.5        # alert if the move is at least this big
HIGH_LOW_WINDOW_DAYS = 365       # alert on a new 52-week high/low

# Data quality rules
MAX_DAILY_MOVE_PCT = 5.0         # a bigger one-day move is flagged for review
PLAUSIBLE_RANGE = {"USD": (40, 200), "GBP": (50, 250), "AUD": (25, 150), "EUR": (40, 220)}
