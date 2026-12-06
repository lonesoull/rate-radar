# How Rate Radar works (so you can explain it to clients)

## The one-sentence pitch
"It's an automated pipeline: every weekday it pulls data from public APIs, cleans and checks it, stores the history, alerts on unusual moves, and feeds a live dashboard. It runs for free with no server."

## The ETL pattern (the words clients and job posts use)
**ETL = Extract, Transform, Load.** Almost every data or automation job is this pattern.

| Step | File | What it does |
|---|---|---|
| Extract | `pipeline/extract.py` | Calls the APIs. Retries up to 3 times if the network fails. |
| Transform | `pipeline/transform.py` | Converts rates, rejects bad values, removes duplicates, flags big jumps. |
| Load | `pipeline/store.py` | Saves to CSV files. Here, the "database" is just files in the repo. |
| Alert | `pipeline/alerts.py` | Compares today with 5 trading days ago and with the last year. |
| Orchestrate | `pipeline/run.py` | Runs everything in order and writes `dashboard.json` for the website. |

## Key ideas to be able to explain
1. **Incremental updates:** after the first run it fetches only the last 10 days, not everything, which makes it fast and polite to the API. The overlap catches late corrections.
2. **Idempotent:** running it twice produces the same result, with no duplicates. This matters for any scheduled job.
3. **Data validation:** values that are missing, negative or outside a plausible range are dropped and logged. It never shows the client garbage.
4. **Fail-soft:** if the inflation API is down, yesterday's inflation data is kept and the currency update still runs.
5. **Tests:** `tests/test_pipeline.py` checks the cleaning and alert logic using fake data, so it doesn't need the internet.
6. **Scheduling:** GitHub Actions is a free scheduler and server. The `cron` line `37 16 * * 1-5` means 16:37 UTC, Monday to Friday.
7. **Alerts without passwords:** the workflow opens a GitHub issue, and GitHub sends the email. There are no email passwords to store.

## The dashboard
- `index.html` is the page structure, `assets/style.css` the look, and `assets/app.js` draws the charts as SVG (no chart library).
- Charts follow accessibility rules: a colourblind-safe palette, a legend plus labels at the end of each line, a "Show as table" option, keyboard support (Tab to a chart, then the arrow keys), and dark mode.
- An "indexed to 100" chart compares currencies with very different values (₹61 vs ₹120) fairly on one scale.

## How to sell this
Typical gigs it matches: "automate my weekly report", "build a dashboard from our Google Sheet", "scrape or pull data from an API daily", "alert me when X changes".
Pitch: "I build small automated pipelines like Rate Radar [link]: your data refreshed daily, checked for errors, on a dashboard you can share, with email alerts. It runs on free infrastructure, so there's no monthly server bill."

## Practise these
1. In `pipeline/config.py`, add `"SGD"` to `CURRENCIES` and a range to `PLAUSIBLE_RANGE`, then run `python -m pipeline.run`. A new currency appears.
2. Change `ALERT_THRESHOLD_PCT` to `1.0` and rerun. More alerts appear.
3. Run `python -m unittest -v` and read one test to see what it checks.
