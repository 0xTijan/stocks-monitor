# Data scripts
**You don't need these to run the app.** The backend imports the JSON files in this folder into PostgreSQL
by itself and downloads newer prices from the exchanges (see the main README).

Use them only to refresh the files or to add stocks/indexes:
1. `npm install`
2. Add the ISIN to `config.js`.
3. Run `node sync.js` to download the price history and details.
4. Start the app: every stock or index that isn't in the database yet is imported.

`get_wiener.js` does the same for Austrian stocks (uncomment the ids in `config.js` first).

Kuna to euro conversion and stock splits are applied during import. For a new split, add it to `SPLITS` in
`backend/src/services/priceStore.ts`. Prices that are already saved are corrected once, at the next start.

`reported.json` has past dividends and earnings per share, with their sources. It is written by hand, and the backend takes over what is new
at the next start. Newer ones are found by the app itself, see [the technical page](../docs/technical.md#dividends-and-results).

`owners.json` has the owners of each company from its yearly report, with the date and source. It is written by hand.

`fundamentals.json` has the yearly statements of every company: the main numbers and all lines of each report, in the currency of the report.
The backend takes it over at every start and adds new years itself, see [the technical page](../docs/technical.md#yearly-statements).
