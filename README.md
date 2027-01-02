# Stocks Monitor - In the works....
Tracking:
- **Ljubljana Stock Exchange (LJSE)** and
- **Zagreb Stock Exchange (ZSE)**

## Run it on your PC
You need [Node.js](https://nodejs.org) 20+ and PostgreSQL ([Postgres.app](https://postgresapp.com) or `brew install postgresql` on a Mac).

- **Mac:** double-click `start.command`
- **Linux:** run `start.sh` (in most file managers: right-click > Run as a Program)
- **Terminal:** `npm start`

The website opens at http://localhost:3000. The first start creates the `stocks_monitor` database and imports the
saved price history. Every start then downloads only the prices that are missing, and skips that
if you already have the latest ones. While the app stays open it checks again every hour. Without internet it works with the saved data.

`start.command` and `start.sh` first get the latest version with `git pull`, and new packages are installed by themselves.
To update, close the app and start it again. If the update fails, for example without internet, the version you have starts.
With `npm start` you run `git pull` yourself.

**On your phone:** when the app starts, its window shows a QR code, and so does **Settings > Open on your phone**. Scan it with the phone's camera while the phone is on
the same Wi-Fi. The computer must stay on. Away from home, [Tailscale](https://tailscale.com) on both devices works too.
The app has no password, so don't open port 3000 to the internet.

To see only one country, put `SHOW_ONLY=si` (Slovenia) or `SHOW_ONLY=hr` (Croatia) in `backend/.env` and start the app again.
Prices of both countries are still downloaded and saved, so nothing is lost when you remove the line.

To show only the business of the companies, without charts, put `FOCUS=fundamentals` in the same file (or `FOCUS=technical` for the view with charts). The switch between both views is then hidden.

To show your own name on the pages and the browser tab, put `SHOW_BRANDING=true` and `BRANDING_NAME=My Stocks` in the same file.

If PostgreSQL asks for a login (usual on Linux), copy `backend/.env.example` to `backend/.env` and fill it in.

## What you can do
- **Market:** every company on one line, placed by the day's change, a year, RSI, P/E, ROE, debt, growth, dividend yield, or your own measure such as `EMA(20) / EMA(100)`.
- **Chart:** daily to yearly candles, indicators, comparisons and ratios such as `SBITOP / CBX`. Start typing to change the company.
- **Gold and silver:** daily prices in euros, per ounce or gram, on the charts, in scripts and in your portfolio.
- **News:** articles of Slovenian, Croatian and world media and official announcements in one list, matched to the companies, with search and filters. Save what you want to read later. Marks on the chart show when there was news, and the bell tells you about the companies you own or follow.
- **Draw:** trend lines, levels, rectangles, Fibonacci, text and a measuring tool. Drawings are saved per symbol.
- **Portfolio:** your trades, dividends and cash in one or more portfolios, with their value over time, gains, risk, a comparison with an index, and reports from your own scripts.
- **Fundamentals:** a window for each company with its valuation, results, balance sheet and dividends over the years, its reports and announcements. With a score by rules you can read, a comparison with other companies, and a fair value calculator. Every number can be corrected, and used in scripts, on the market line, in the lists and as a line on the chart. A local AI explains them and answers questions.
- **Lists and layouts:** your own lists of companies, lists that a script fills, columns of your choice, and saved chart setups.
- **Script:** screen and chart stocks with the [scripting language](parser/docs.md), with about 80 ready scripts and an editor that helps while you type. The chart and the script stay in step.
- **Local AI:** ask about companies, prices, results and your portfolio, have a script written, or add a purchase to your portfolio with one sentence, in English or Slovenian. It also sums up each trading day for the whole market and for your portfolio. A model in [Ollama](https://ollama.com) on your computer answers, the app looks up the numbers and checks the scripts. Put `AI_MODEL=gemma4:12b` in `backend/.env` to turn it on.
- **Strategy tests:** try a strategy on past prices, with broker fees and against an index.
- **Your own indicators and news:** save your indicators and scripts, and let the app tell you when a company starts to match one.
- **Fundamentals focus:** one switch turns the page from charts to a table with the profits, debts, dividends and scores of all companies.
- **What’s new:** announcements, coming dividends, yearly reports and companies that are cheap for their own history, in one list.
- **Owners:** who owns each company, from its yearly report, and who decides.
- **Your companies as one:** your share of their profits and debts, the P/E of the whole portfolio, and the dividends of the next 12 months.
- **Settings:** English or Slovenian, two page layouts (Market and Classic), nineteen color themes, a glass look, and the documentation. Drag the lines between the parts of the page to resize them.

More in the [guide](docs/guide.md). In the app it is at http://localhost:3000/docs, where you can search it and run the examples.
How it works inside, for engineers: [docs/technical.md](docs/technical.md).

Everything you save is stored in the same local database.

## Project structure
`/scripts`
- saved price history and details that the backend imports, and the scripts to download them again

`/backend`
- backend server
- APIs
- database setup and price updates

`/frontend`
- NextJS app

`/parser`
- scripting language, compiled to WASM for the website

`/sql`
- schema
- ...

`/analysis`
- ...




