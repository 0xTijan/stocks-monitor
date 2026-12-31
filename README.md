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

To update, close the app, run `git pull` and start it again. New packages are installed by themselves.

If PostgreSQL asks for a login (usual on Linux), copy `backend/.env.example` to `backend/.env` and fill it in.

## What you can do
- **Chart:** daily to yearly candles, indicators, comparisons and ratios such as `SBITOP / CBX`. Start typing to change the symbol.
- **Draw:** trend lines, levels, rectangles, Fibonacci, text and a measuring tool. Drawings are saved per symbol.
- **Logos:** taken once from the companies' websites and the exchanges, then kept in the database.
- **Watchlists and layouts:** your own lists, and saved chart setups.
- **Script:** screen and chart stocks with the [scripting language](parser/docs.md). The toolbar and the script stay in step.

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




