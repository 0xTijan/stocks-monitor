# Stocks Monitor - In the works....
Tracking:
- **Ljubljana Stock Exchange (LJSE)** and
- **Zagreb Stock Exchange (ZSE)**

## Run it on your PC
You need [Node.js](https://nodejs.org) 20+ and PostgreSQL ([Postgres.app](https://postgresapp.com) or `brew install postgresql` on a Mac).

- **Mac:** double-click `start.command`
- **Linux:** run `start.sh` (in most file managers: right-click > Run as a Program)
- **Terminal:** `npm install` once, then `npm start`

The website opens at http://localhost:3000. The first start creates the `stocks_monitor` database and imports the
saved price history. Every start then downloads only the prices that are missing, and skips that
if you already have the latest ones. While the app stays open it checks again every hour. Without internet it works with the saved data.

If PostgreSQL asks for a login (usual on Linux), copy `backend/.env.example` to `backend/.env` and fill it in.

## Project structure
`/scripts`
- saved price history and details that the backend imports, and the scripts to download them again

`/backend`
- backend server
- APIs
- database setup and price updates

`/frontend`
- NextJS app

`/screener`
- ...

`/sql`
- schema
- ...

`/analysis`
- ...




