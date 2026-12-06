# Case study: Rate Radar, an automated currency and inflation dashboard

**Type:** Studio project (portfolio) · **Built by:** Northlane Studio
**Live:** https://rate-radar-lilac.vercel.app · **Code:** github.com/lonesoull/rate-radar

## The problem
Freelancers, exporters and small businesses that invoice in US dollars, pounds, Australian dollars or euros are paid in rupees. Their income moves with the exchange rate, but checking rates by hand is tedious and easy to forget, and nobody notices a big move until after the invoice has been paid.

## What we built
An automated pipeline and dashboard that:
- downloads daily reference rates and annual inflation data from public APIs,
- validates and cleans every value, and keeps a full history going back to 2021 (6,000+ rows),
- flags unusual moves and 52-week highs and lows, and sends an email alert,
- shows everything on a fast, mobile-friendly dashboard with an invoice converter.

## How it works
GitHub Actions runs a Python pipeline every weekday: Extract → Transform → Load → Alert. Results are committed to the repository and Vercel redeploys the dashboard automatically. Automated tests check the cleaning and alert logic on every run.

## Results
- **Zero running cost:** no servers, databases or paid APIs.
- **Hands-off:** updates and alerts happen without anyone logging in.
- **Trustworthy:** bad data is rejected and logged, the quality panel shows the row count and pipeline status, and raw data can be downloaded.
- **Accessible:** colourblind-safe charts, table views, keyboard support and dark mode.

## Adapting it for your business
The same pattern works for sales exports, ad spend, stock levels, website analytics or any API: your numbers, refreshed and checked daily, with alerts when something changes.
