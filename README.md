# Rate Radar

**Live: https://rate-radar-lilac.vercel.app**

**A live dashboard for the Indian rupee against the US dollar, British pound, Australian dollar and euro, with inflation in all four markets. It updates itself every weekday.**

Built by [Northlane Studio](https://northlanestudio.netlify.app) as a portfolio project: an automated data pipeline, data-quality checks, alerts and an interactive dashboard, all running for free.

## What it does
- **Extract:** downloads daily ECB reference rates (via [Frankfurter](https://frankfurter.dev)) and annual inflation (via the [World Bank API](https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG)).
- **Transform:** converts rates to "rupees per 1 unit", validates every value (missing, negative, implausible), removes duplicates and flags suspicious one-day jumps.
- **Load:** merges new data into the stored history (`data/*.csv`). Re-fetching the last 10 days picks up any corrections.
- **Alert:** detects big moves (≥1.5% over 5 trading days) and new 52-week highs and lows, then opens a GitHub issue, and GitHub emails you.
- **Dashboard:** headline numbers, interactive charts with hover details and table views, an invoice converter, an alert feed, and a data-quality panel. Supports dark mode and works on mobile.

## Architecture
```
GitHub Actions (weekdays 16:37 UTC)
  └─ python -m pipeline.run
       extract.py  → APIs (Frankfurter, World Bank)
       transform.py→ clean, validate, merge, quality report
       alerts.py   → big moves, 52-week highs/lows
       store.py    → data/fx_daily.csv, data/inflation.csv, data/dashboard.json
  └─ commits data/ → Vercel redeploys → dashboard (index.html + assets/app.js)
  └─ new alerts?  → GitHub issue → email
```
No servers, no paid services and no API keys. The Python code uses only the standard library.

## Run it yourself
```bash
python -m pipeline.run      # fetch + update data
python -m unittest -v       # run the tests
python -m http.server 8000  # then open http://localhost:8000
```

## Deploy (free)
1. **Dashboard:** go to vercel.com → Add New → Project → import this repo → Framework preset: "Other" → Deploy.
2. **Automation:** it's already on. The workflow in `.github/workflows/update.yml` runs every weekday. To test it now, open the **Actions** tab → "Update data" → **Run workflow**.
3. **Alerts by email:** GitHub emails you about new issues on your own repos by default. Check *Settings → Notifications* on GitHub.

## Customising for a client
Everything adjustable lives in `pipeline/config.py`: currencies, countries, alert thresholds and history length. The same pattern works for any public or private data source, such as sales exports, ad spend or stock levels.

*Rates are ECB reference rates, for information only. They're not trading rates or financial advice.*
