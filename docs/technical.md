# How the app works

For engineers, and for anyone who wants to change the app: its parts, where the data comes from, and how every number is calculated.

<!-- figure: architecture -->

## Overview

Three programs run on one computer. Nothing is in the cloud.

| Part | What it is | Address |
| --- | --- | --- |
| Database | PostgreSQL, started outside the app | `localhost:5432` |
| Backend | Node.js with Express 5, TypeScript run by `ts-node` | `127.0.0.1:3001`, only for this computer |
| Website | Next.js 15 with React 19 and Tailwind 4 | port `3000`, also for the home network |

Four decisions explain most of the code:

- **The browser calculates, the backend stores.** The backend downloads, cleans and serves. Indicators, screens and the portfolio are calculated in the browser.
- **Only inputs are saved.** Prices and typed-in entries are in the database, results are not. A fixed calculation therefore corrects the past as well.
- **One language for everything that is calculated.** The menus of the chart write a script, and the engine runs it. There is no second way to get an indicator.
- **The browser knows only one address.** `next.config.ts` forwards `/api/*` and `/daily-update` from port 3000 to the backend.

## Where things are

| Folder | What is in it |
| --- | --- |
| `backend/src/services` | The work: database setup, downloads, metals, portfolio, logos |
| `backend/src/routes` | Addresses of the API |
| `frontend/src/lib` | Calculations and data, mostly without React |
| `frontend/src/components` | `terminal` is the page, `chart` the chart, `portfolio` and `docs` the rest |
| `frontend/public/wasm` | The built script engine. It is in git, so Rust isn't needed to run the app |
| `parser/parser_core` | Reads scripts |
| `parser/evaluator_core` | Checks and calculates them |
| `scripts` | Price history for the first start, as JSON, and the tools that made it |
| `scripts/reported.json` | Past dividends and earnings per share, with their sources |
| `scripts/fundamentals.json` | Past yearly statements, with their sources |
| `sql/schema.sql` | All tables |
| `docs`, `parser/docs.md` | This documentation |

The folders `analysis`, `cli` and `test` are older experiments, which the app doesn't use.

## From start to chart

1. `start.sh` gets the newest version with `git pull --ff-only`. If that changed something, it starts itself again.
2. `npm start` first runs `scripts/install_packages.js`. It compares a SHA-256 of the package files with the last one, and runs `npm install` only after a change.
3. `concurrently` starts the backend and the website. When one stops, so does the other.
4. The backend creates the database and the tables if they are missing, and imports every company from `scripts/data_stocks` that isn't saved yet. Each one is imported in a transaction of its own, so an interrupted import just continues the next time.
5. Only now does it accept requests. Downloading prices and logos goes on in the background.
6. The page loads the saved settings and the list of companies, turns the chart settings into a script, and runs it.

## Database

`sql/schema.sql` runs at every start. Each statement has `IF NOT EXISTS`, so it is also the place for changes to the tables.

| Table | One row is | Key |
| --- | --- | --- |
| `stocks` | A company, or gold or silver (`mic = 'METAL'`) | `isin` |
| `indexes` | An index | `isin` |
| `index_members` | A company in an index, with its weight. Imported, but not used yet | both `isin` |
| `daily_prices` | One day of a company | `stock_isin`, `date` |
| `index_values` | One day of an index | `index_isin`, `date` |
| `sync_state` | How far the prices of an item are downloaded | `isin` |
| `announcements` | Titles and links of what companies published | `stock_isin`, `language`, `id` |
| `articles` | Title, short text and link of a news article. `business` means that it is from a business section | `id`, also `url` |
| `article_stocks` | A company that an article is about | `article_id`, `stock_isin` |
| `news_marks` | What was saved for later or opened: `a` with the id of an article, or `e` with ISIN, language and number of an announcement | `id` |
| `news_sources` | When a news source was last read, and what went wrong the last time | `source` |
| `dividends` | A dividend for one share | `id` |
| `results` | Earnings per share of one year | `stock_isin`, `year` |
| `fundamentals` | The statements of one yearly report: `main` has the main numbers, `lines` all of them | `stock_isin`, `year` |
| `fundamental_fixes` | A main number typed in by the user | `stock_isin`, `year`, `name` |
| `portfolios` | A portfolio | `id` |
| `portfolio_entries` | A purchase, sale, dividend, split, deposit, withdrawal, interest or fee | `id` |
| `user_data` | One setting of the website, as JSON | `key` |
| `ai_chats` | A conversation with the AI: `place`, `title` and `messages` | `id` |
| `logos` | A logo, as bytes | `isin` |

- `DATE` is read as the text `YYYY-MM-DD`. As a JavaScript `Date`, it would move by a day because of the time zone.
- `NUMERIC` comes as text, and the website or the engine turns it into a number.
- Prices are saved with two decimals.
- `stocks.last_price` is a copy of the newest row in `daily_prices`, renewed with every save.

### What `user_data` holds

| Key | Value |
| --- | --- |
| `workspace` | The chart now: symbol, candles, indicators, script, range. With `SHOW_ONLY` it is `workspace:si` or `workspace:hr` |
| `panels` | What the page is about (`focus`, with `businessLens` and `table` for the fundamentals), page layout (`page`, and `phonePage` for screens under 768 pixels), sizes of the parts, chosen list (`watchlist`), the order of the market line (`lens`) and the columns of the lists (`columns`) |
| `measures` | The user's own measures: `name`, `code` of the calculation, `unit`, `middle` and `lowFirst` |
| `indicators` | The user's own indicators: `name`, `code` in the script language, `params`, and `drawable` if the menu can show it |
| `scripts` | The user's own scripts in the library: `name`, `about`, `code`, and where the results are used: `watch` (`in` or `both`) for news, `list` for a list of companies, `report` for the portfolio page |
| `news` | `items`: what changed in a script on a day. `scripts`: what each script found last |
| `newsVisit` | When the News page was last open |
| `seenNews` | Ids of what was already seen in What’s new |
| `watchlists`, `layouts` | Lists and saved charts |
| `drawings:KRKG` | Drawings of one symbol. Points are a date and a price, not pixels |
| `metal-unit` | `oz` or `g` |
| `fees` | Broker fees for strategy tests: `percent`, `minimum`, `monthly` |
| `script_version` | Version of the script language in which everything is saved |

The color theme is in `localStorage`. The language and the layout are in cookies, because the server needs them to draw the documentation. So each device has its own.

## Prices

### Where they come from

| What | Source |
| --- | --- |
| Companies and indexes | The history service of the Ljubljana and Zagreb exchanges, as JSON |
| Gold and silver | Yahoo Finance: futures `GC=F` and `SI=F`, and the rate `EURUSD=X` |
| Logos | The website of the company, otherwise the exchange |
| News | Feeds (RSS) of Forbes Slovenija, Delo, N1, Siol.net, tportal, BBC and the European Central Bank. The section pages of Lider, and the news pages of Krka and NLB |

There is also code for Vienna, but no Austrian company is saved.

### When they are downloaded
`syncPrices` runs when the backend starts, every hour, when the page opens, and with the refresh button. Calls at the same time share one run. An item is checked when one of these is true:

- it has no prices yet,
- it was last checked before the last close, which is 18:00 on a weekday,
- it is a weekday between 9:00 and 18:00, and the last check was at least an hour ago.

The times are those of the computer. Holidays are not known, so on a holiday the app asks and gets nothing new.

### What is downloaded
Four items at a time. Each starts at `synced_through`, **including that day**, because it may have been saved before the market closed. Rows are saved with `INSERT … ON CONFLICT DO UPDATE`, so downloading twice changes nothing.

An item without any prices is downloaded year by year from 2015, because the exchanges refuse long ranges. The status 400 means "nothing for these days", not an error. If a download fails, `sync_state` stays as it was, and the next run asks for the same days again.

### How they are cleaned
All of this is in `priceStore.ts`, before saving:

- **Several rows in a day:** trades outside the order book (`BLOCK`, `OTC`) are dropped when there is a regular row.
- **Kuna:** prices before 2023 are divided by 7.5. This is not the official 7.5345, so the portfolio corrects it when it needs the price that was really paid.
- **Splits:** the list `SPLITS` has a date and a factor. Older prices are divided by it, and older volumes multiplied. A factor below 1 is the opposite, many shares merged into one. Prices that were saved before a split was on the list are corrected once, at the next start (`correctSplits` in `initDatabase.ts`). `stocks.corrected_split` remembers it.

Some splits also give a company a **new ISIN**, and the exchange then stops giving prices under the old one. `NEW_ISINS` in `priceStore.ts` says which one to ask for. In the database, the company keeps its old ISIN, so trades, lists and drawings stay connected.

Splits that are not in the list are found later, in two places: for the all-time high, and in the portfolio. A fall in one day to a third or less counts as a split if the ratio is within 3% of a whole number. A split 1:2 is not found, because a real fall can look the same.

### Gold and silver
They are saved like companies, always in euros for one troy ounce. Each price is a future in dollars, divided by the euro rate of the same day:

```math
P_{\text{EUR}} = \frac{P_{\text{USD}}}{\text{EURUSD}}
```

The daily silver prices of the source follow a contract that hardly trades any more. So the last 700 days are put together from hourly prices, and a trading day starts at 18:00 New York time the evening before. Grams are calculated on reading, with 31.1034768 g in an ounce.

## Dividends and results

### Their sources

| What | Ljubljana | Zagreb |
| --- | --- | --- |
| Past numbers | `scripts/reported.json`, put together from announcements on SEOnet | the same file, from announcements on EHO |
| New dividends | The page of the share, every 20 hours. It shows only the latest one | Decisions of shareholders' meetings on EHO, every 72 hours |
| New results | Yearly reports on SEOnet, from February, every 72 hours | Audited yearly reports on EHO, the same |

`syncReported.ts` runs at the start and every hour, one company after another.

Yearly reports are ESEF files: a zip with a web page, in which the numbers have tags. `esef.ts` looks for `ifrs-full:BasicEarningsLossPerShare` of the whole year without other dimensions. To be safe, the number is compared with the profit of the owners divided by the number of shares, and it is saved only when the two are close. A report without the tag, or with a strange number, is skipped. Its `id` stays in `sync_state.results_tried`, so that a large file isn't downloaded twice.

### What is saved
Amounts are saved as they were published. On reading, `reported.ts` turns kuna into euros with the official rate 7.5345, and divides everything from before a split on the `SPLITS` list by its factor.

- **`origin`** is `list` (the file), `web` or `user`. At every start the rows from the file are written again, so corrections in a new version arrive by themselves.
- **`hidden`** marks what the user deleted or replaced. The row stays, so that the same number isn't added again.
- **The same dividend** is recognized by its amount and a date up to 10 days away.
- **`stocks.yield_from`** is the day from which all dividends of the year before are known. Before it, the yield is missing, and not 0.

### In scripts
The engine loads `/api/reported` only when a script has `pe`, `eps` or `dividend_yield`. For day *t*, with closing price *P*:

- *E* is the result with the newest day of publishing that is not after *t*. It counts for 550 days.
- *s* is the newest ex-date that is not after *t*. If it is more than 400 days old, the yield is 0.
- Dividends are added up over the 300 days before *s*, and not over a year before *t*. Otherwise two yearly dividends would count at once when one comes a few weeks earlier than last year.

```math
\text{pe}_t = \frac{P_t}{E_t} \;\text{ for } E_t > 0
\qquad
\text{dividend\_yield}_t = \frac{100}{P_t} \sum_{s - 300 < d \le s} D_d
```

The yearly numbers, such as `revenue` or `roe`, work the same way, with `/api/fundamentals`. It is loaded only when a script has one of the words in `YEARLY` (`words.rs`).

- `allFundamentals` sends the main numbers of every year with the day of its report and the number of shares. It uses the same function `withFixes` as the window, so corrections, kuna and shares are the same.
- `year_on` picks the newest year that was published by day *t*, for at most 550 days. `Year::number` in `market.rs` has the formulas, which are those of `fundamentals.ts`.
- A year that was typed in without a report gets the day of its results, or 30 April of the next year.
- These words came after people had scripts of their own. So `check.rs` lets them be names, and a name always goes before a word.
- `lib/reportWords.ts` lists them once for the website: the suggestions, the columns of results, the menu of the chart and the AI.

## Yearly statements

The income statement, balance sheet and cash flow statement of each company, one row in `fundamentals` for a year. The numbers are for the whole group.

### How a report is read
ESEF reports mark every number with a name from a common dictionary, such as `ifrs-full:Revenue`. They have been required since the results for 2021.

1. `esef.ts` opens the zip, also a zip inside it, and takes the web pages and the two files that say how the lines are ordered (`_pre.xml`) and called (`_lab-en.xml`).
2. `statements.ts` reads each marked number with its sign, its scale and its year. Numbers of a part of the company are left out. When a report has the group and the parent company side by side, the group counts.
3. `fundamentals.ts` in `helpers` finds the 18 main numbers, for example `revenue`, `equity` and `operating_cash`. Companies use different names for the same thing, so each has a list of names, and debt is the sum of all loans and bonds without the leases.

Mistakes in the reports that are corrected on reading:

- **Kuna after 2022.** The number is in euros, only its mark is wrong.
- **Thousands that the report doesn't mention.** The profit is then a thousand times too small for the earnings per share, and all amounts are multiplied.

### What can be missing
- **`kind`** is `company`, `bank` or `insurer`. Banks have net interest and net fees as `revenue`, insurers the insurance revenue, before 2023 the net premiums earned. Both have no `debt`, because borrowed money is their business.
- **A number that the report doesn't say is missing, and not 0.** Debt is 0 only when the balance sheet has no loans and the cash flow shows no new ones.
- **`liabilities`** follows from assets and equity when it isn't written, and the owners' part from the total without minority owners.

### Where the years come from
`scripts/fundamentals.json` has the years up to 2025, put together with the same code and checked. Cinkarna and Equinox publish reports without marks, so their numbers were copied by hand. The year before the first report comes from its comparison column. A year stays as it was first published, even if the company changes it a year later.

Newer years are read by `syncReported.ts` from the same file as the earnings per share. Rows are `list` or `web`, as with dividends, and the list goes first.

The table of the fundamentals focus (`CompanyTable.tsx`) gets everything in one request, `/api/fundamentals/companies`: for each company the same as its window loads, without the lines of the statements. Its columns are in `companyTable.ts` and use the same rows and the same `numbersOf` and `score` as the window, so the two can't disagree. In this focus `Terminal.tsx` doesn't run the script of the chart, and `pickSymbol` opens the page of the company. That is the same `CompanyWindow.tsx` with the prop `page`, at the address `#company/` and the symbol. `PriceLine.tsx` draws its price from `/api/general/:symbol/closes`, which has only days and last prices. What stands side by side in it depends on the width of the part (container queries) and not of the screen.

Amounts are saved in the currency of the report. `/api/fundamentals` turns kuna into euros. Numbers typed in by the user are in `fundamental_fixes`, which no import touches, and the answer names them in `typed`.

### The window
`frontend/src/lib/fundamentals.ts` has every row of the window with its explanation and its formula. Everything apart from the 18 main numbers is calculated in the browser, and a result without one of its numbers is missing. With the price *P* and the number of shares *N*:

```math
\text{P/B} = \frac{P \cdot N}{\text{owners' equity}}
\qquad
\text{net debt} = \text{debt} + \text{leases} - \text{cash}
\qquad
\text{EV/EBITDA} = \frac{P \cdot N + \text{net debt} + \text{minority}}{\text{operating profit} + \text{depreciation}}
```

- **Today** is the newest price with the newest year, and dividends of the last 365 days. A past year has its last price and its own numbers.
- **The number of shares** is that of today without those the company itself owns. It follows from the owners' profit divided by the earnings per share. If those of an older year are not known, its P/B and other values that need the shares are missing, because there may have been more or fewer.
- **The score** and the sentences under *What stands out* are fixed rules in `score.ts`. A rule is met, not met or unknown, and unknown ones don't count. The sentences have a weight, and the seven heaviest are shown.
- **Usual** is the median of the past years, with at least three. **Growth in a year** is the yearly rate over at most five and at least three years, and needs a profit at both ends.
- **The fair value** in `fairValue.ts` discounts the price after *n* years. *g* is the growth, and *r* the return that the user wants:

```math
V = \frac{\text{EPS} \cdot (1+g)^n \cdot \text{PE}}{(1+r)^n}
\qquad
g_{\text{expected}} = \left(\frac{P}{\text{EPS} \cdot \text{PE}}\right)^{1/n} (1+r) - 1
```

- **Slovenian names** of the lines in `lineNames.json` are mostly the official ones from the reports. Lines of Croatian companies without one keep their English name.
- **Reports and announcements** come from `companyNews.ts`, which reads SEOnet and EHO when the tab is opened. They are remembered for three hours and not saved.
- **What’s new** reads the table `announcements`, filled by `announcements.ts` as a part of `syncReported.ts`. Ljubljana is asked every three hours for each company, in both languages. In Zagreb the page of one company is 1 MB, so its rows are saved when it is loaded for dividends, every 72 hours. In between there is one small page with the newest of all companies. Dividends, reports and good prices have no table: `companyNews.ts` in the frontend works them out from `/api/fundamentals/companies`, and `reachedOn` finds the day of a good price in the saved prices. What was seen is in `seenNews` of `user_data`.

### News

`syncNews` in `services/news.ts` runs at the start and every hour, after the prices. All sources are read at the same time, and one that fails is noted in `news_sources` without stopping the others.

- **Sources** are in `config/newsSources.ts`. Each has an address, a country (for `SHOW_ONLY`), and patterns for its business section (`business`) and for what is never read (`skip`), such as sports and paid articles. Only websites that offer a feed, or whose `robots.txt` allows programs to read the page, are in the list.
- **Saved** is what comes from a business section or is about a company: the title, up to 400 letters of the short text, the link and the time. The whole article is never saved. Nothing is deleted. A feed only has the newest articles, so there is a gap when the app was off for long.
- **Lider** has no feed. Its section pages have titles without dates, so each new article is opened once for its date, at most 60 in one run.
- **Companies** are found by `helpers/companyNames.ts` in the title, the short text and the keywords. Each company has names that are `sure`, such as `Luka Koper` in all its endings. Names that are `maybe` are also a river, a mountain or an ordinary word, so they need another word that fits, such as “dividend”. `not` cuts out other meanings, such as a basketball club. A new company without a rule is looked for by its exact name. After each start all saved articles are looked through again, so a better rule also counts for the past.
- **The list** is put together by `readNews` from `articles` and `announcements`. `next` in the answer is the place where the next page starts.
- **What is new** is what was saved after `since`, a time that the website sends. `useArticles.ts` keeps it in `newsVisit` of `user_data`. Coming back within 30 minutes doesn't change it. Articles older than 14 days are never new, also when they were only found now.
- **The page** is `components/news/NewsPage.tsx`, at the address `/#news`. It asks for 50 at a time, and every filter is a part of the request. While it is open and something arrives, it offers to load the list again and doesn't move it by itself.
- **The marks on the chart** (`chart/NewsMarks.tsx`) are buttons above the canvas. A news item belongs to the last candle that starts on its day or before it. Marks closer than 20 pixels become one, counted from the newest, so the groups change with the zoom and not when the chart is moved.
- **The bell** asks every five minutes for the newest 100 about the companies in the portfolio and in the user's own lists (`useMyArticles.ts`). What was seen is in `seenNews`, for both focuses. An announcement has the same key in both languages, so it doesn't come back after the language is changed.

## Backend API

Everything is under `/api`, in JSON. Dates are `YYYY-MM-DD`, and prices accept `?from=` and `?until=`.

| Address | What it gives |
| --- | --- |
| `GET /stocks`, `/indexes` | All companies or indexes, without prices |
| `GET /stocks/prices`, `/indexes/prices` | Prices of all of them, by `isin` |
| `GET /general/:symbol` | One item with its prices, also gold and silver |
| `GET /market` | Changes over several periods, the high and a small line for every item |
| `GET /market/days` | The last twelve trading days, and when the backend last downloaded prices |
| `GET /metals`, `PUT /metals/unit` | Gold and silver, and their unit |
| `GET /portfolios` | Portfolios, entries, and the prices needed to calculate them |
| `POST`, `PUT`, `DELETE /portfolios…` | Changes portfolios and `/portfolios/entries` |
| `GET /portfolios/close/:symbol/:date` | The price on a day, for the entry form |
| `GET /reported`, `/reported/:isin` | Dividends and earnings per share: of all companies for the engine, or of one with its sources |
| `POST`, `PUT`, `DELETE /reported/:isin/dividends…` | Changes them, also with `/results` |
| `GET /fundamentals` | The main numbers of all companies and years, for the engine |
| `GET /fundamentals/:isin` | The yearly statements of one company, the newest year first, in euros |
| `GET /market/last-day` | What was traded on the newest day, with the turnover that is usual |
| `GET /fundamentals/:isin/news` | Links to its reports and announcements, `?language=sl` |
| `GET /news` | Articles and announcements, the newest first. `?language=`, `topic=companies` or `economy`, `isins=`, `sources=`, `search=`, `from=`, `until=`, `since=`, `new=1`, `saved=1`, `limit=`, and `after=` for the next page |
| `GET /news/overview` | How many are new after `since=`, the companies of the week, and the sources with the time and error of the last try |
| `GET /news/titles/:isin` | Day and title of up to 2,000 news about one company, for the marks on its chart |
| `POST /news/check` | Reads all sources now, and answers when it is done |
| `PUT /news/marks/:id` | `{ saved, opened }`, only what changes |
| `PUT`, `DELETE /fundamentals/:isin/:year/:name` | Corrects one main number, or takes the correction back |
| `GET /user-data`, `PUT` or `DELETE /user-data/:key` | Settings of the website |
| `GET /logos`, `/logos/:isin` | Which logos there are, and one of them |
| `GET /ai`, `/ai/models` | The model and if it can be reached, and all installed ones |
| `POST /ai/chat` | The answer of the model, while it is being written |
| `GET`, `POST`, `PUT`, `DELETE /ai/chats…` | Saved conversations |
| `GET /branding`, `/phone` | Your own name, and the QR codes |
| `GET /daily-update` (without `/api`) | Downloads new prices, and answers when it is done |

A mistake in what was typed in gives the status 400 with `{ "error": "…" }`. The messages are in English, and `tError` on the website translates them.

`FOCUS` is sent by `/api/start`. While it is set, it wins over the saved `panels.focus` and the switch isn't shown. The saved choice stays and counts again without the line.

`SHOW_ONLY` becomes the SQL condition `VISIBLE` in `config/country.ts`. Only reading uses it. Downloads and the portfolio ignore it.

## Website

`Terminal.tsx` is the whole page and holds its state. There is no state library. Four things are worth knowing:

- **Everything drawn comes from a script.** `buildScript` turns the menus into `CHART(...)`, and `parseScript` reads it back. If a script does more than the menus can show, the chart keeps the script itself.
- **Only the newest answer counts.** Each run has a number. An answer with an older number is thrown away, so a slow script can't replace a newer one.
- **Saving waits 400 ms** after the last change. If the saved settings could not be loaded, nothing is saved either, so that an empty page can't overwrite them.
- **The chart** is `lightweight-charts`. `chartModel.ts` turns the answer of the engine into lines, and `PriceChart.tsx` draws them. Drawings are a layer of their own, `DrawingLayer.ts`, which turns dates and prices into pixels on every frame.

### The editor
`CodeField.tsx` is a plain `<textarea>` with see-through letters. Under it lie two layers with the same text: one with colors, made by `highlight.tsx`, which the documentation uses too, and one that underlines mistakes and knows where the cursor is. All three need exactly the same font and padding. `highlight.tsx` marks the symbols with `data-symbol`. The text field lies on top, so `useSymbolCard` compares the place of the mouse with theirs and shows `SymbolCard.tsx`. Without a mouse, the line below the field has the link.

- **Suggestions** come from `suggest.ts`, without the engine. It looks at the open brackets before the cursor to find out which command and setting it is in. What the words mean is in `words.ts`, and has to match `words.rs`.
- **Mistakes** come from the engine, 400 ms after the last key. `check_script_wasm` does only steps 1 and 2 below, and compares symbols with those that the page already has. Nothing is downloaded.
- **Own indicators** are in `own.ts`, outside of React, because every script that runs may need them. In the menu they have the key `own:` and their id, so a new name doesn't remove them from a chart.

Texts are English in the code, and `sl.ts` has the Slovenian ones. The type `Text` is made from its keys, so a missing translation is a TypeScript error.

Themes are objects in `theme.ts`. The server writes them out as CSS variables, and a small script in `<head>` picks one before the first paint.

### Measures, lists and reports
Ready measures and the user's own are the same type, `Lens` in `market.ts`. Its `id` is `own:` and the id for a measure of the user, so a new name doesn't remove it from the market line or a column. A measure is only an expression. `lensScript` puts it into `FILTER(…) & SORT(property=…)`, and `lensValues` reads the last calculated number of every item. While the user types, `useCheck` checks the same wrapped script, and `check` moves the places of mistakes back by the length of what stands in front.

- **`useLensValues`** calculates the market line and all columns, one script for each. The values are kept by the id and the script, so nobody sees old numbers under a new calculation.
- **`useScript`** runs a saved script for an open list or a report. Lists that are not open don't run. Both hooks run again after new prices, a change of the portfolio or of an own indicator, and ignore answers that come too late.
- **Scripts with the portfolio** wait until it is loaded. Lists count all portfolios together, reports only the one that is open.
- **Hidden amounts:** if a report calculates with `owned`, all its own numbers are hidden too, because they could show how much money there is.

### News from scripts
`lib/news.ts` runs every followed script and compares its results, and `useNews.ts` decides when: after the page has asked for new prices, after every later download, and when a script changes. The page asks `/market/days` every five minutes, and when it becomes visible, whether the backend has downloaded something by itself.

- **A day against the day before.** The engine takes a `today`, and then knows no later prices. So missed days can be made up, and running a day twice gives the same news.
- **The last day runs again** every time, because it may not have been over. Its entry is replaced, and counts as unread only if it is different.
- **A key** of the script, the definitions it uses, `SHOW_ONLY` and the unit of gold is saved with the results. If it changes, the script starts anew, or a changed rule would look like a change of the market.
- **Scripts with the portfolio** are only compared with their last run on an earlier day.
- **Trading days** are days on which a company has a price. Gold is also traded on holidays.

### The AI
The model runs in Ollama. The backend (`services/ai.ts`) only passes messages on, so Ollama doesn't have to be open to the network, and a phone can use it too. Everything else happens in the browser.

- **What the model reads** is made in `lib/ai.ts`. `rules` describes the whole language, with the functions and words of `words.ts`, the companies, the user's own indicators, the lookups and examples, in about 4,500 tokens. It stays the same during a conversation, so Ollama reads it only once. The script in the editor and its mistake go into the newest question, with the language of the answer, because small models mix languages up.
- **The answer** comes as lines of JSON: `{ text }`, `{ thinking }`, and `{ done }` or `{ error }`. An empty line every five seconds keeps the connection open while a model is loaded. When the browser leaves, the backend stops the model.
- **Looking up facts.** The model knows no numbers. When it needs some, its whole answer is a block `lookup` with lines such as `prices KRKG, SBITOP from=2023-01-01`, or a script. `look` in `lib/facts.ts` loads and calculates them, and the model answers with the result, after at most three rounds. This works with every model, also with those that have no tool calls. The words are `company`, `prices`, `market`, `portfolio`, `today`, `risks`, `entries` and `results`.
- **One result, two forms.** `Facts` are cells with a number and its unit. `factsText` writes them in English for the model, and `AiFacts.tsx` shows them in the language of the page. They are saved with the answer.
- **A question always gets an answer.** Small models often write a script for "Which company is the cheapest?" and stop there. If the message is a question and the script isn't a chart, `ask` runs it as a lookup.
- **Numbers are checked.** `strangeNumbers` compares every number of an answer with the facts and the conversation, rounded and in both ways of writing. It can't know if a right number is used in the wrong place.
- **Risks** are found by the rules in `risks`, not by the model. It only gets the list and puts it in words.
- **Entries by text** come as a block `entry`, with lines such as `buy KRKG shares=10 price=182.5 date=2026-12-30`. `lib/entryText.ts` reads them, does the calculations (`total=`, `each=`, `shares=all`) and compares every number with what the user wrote. `AiEntries.tsx` shows them, and its button opens `EntryDialog` filled in. Only that form saves. An entry with the same type, company, date and number counts as saved.
- **The market in short** uses the same `useSummary.ts` with the facts of `lookAtMarket`, and is saved under `marketSummary`. `GET /market/last-day` only returns what was traded on the newest day, because the saved change of other companies is from an older day. It waits until the day in short is done, so the model never writes both at once.
- **The day in short** is written by `useSummary.ts`. It waits for prices and the news of the scripts, loads the lookup `today`, and asks for a few sentences with `writeSummary`. The result is saved in `user_data` under `summary`, with the day, the time, the language and the value of the portfolio. It is written again for a new trading day, another language, or after 17:00 if the day wasn't over and the value has changed. A question in a chat stops it, and it starts again after the answer.
- **Explain it** in the window of a company (`Explain.tsx`) sends the facts of `business` in `lib/facts.ts` with `writeSummary`: the yearly table, what the company costs, its score and what stands out. The lookup `company` has the same facts. Nothing is saved. Both summaries wait until it is done.
- **The chat of a company** (`CompanyChat.tsx`) is the same `useChat`, with the place `company:` and the ISIN. The first question carries the facts of the window (`lookAtCompany`), so the model doesn't have to ask for them. They are sent again when that question no longer fits into what is remembered.
- **Three chats, the same rules.** The chats of the script panel, the portfolio page and a company have the same `rules`, so Ollama keeps what it has read. Only the sentence about the page differs, and which portfolio is looked at.
- **Check and correct.** `ask` finds the scripts in an answer and gives them to `check`, like the editor. If there is a mistake, the model gets the message of the engine and writes the script again, up to two times. Only the block is replaced, the text around it stays.
- **Nothing in an answer is HTML.** `AiText.tsx` makes React elements from a few signs of Markdown. A script runs only after a click.
- **Comparing models:** `lib/aiTest.ts` has 48 requests, 34 of them with a script of ours. An answer is right if it finds the same, in the same order if ours is sorted. Screens are run on four different days, because two different ones could find the same by chance. Charts are compared by their lines, strategy tests by their final value and number of trades. For questions about facts and for entries, a pattern says what has to be looked up or written.

`temperature` is 0.2, because a script should be right rather than original.

## Script engine

About 4,500 lines of Rust, compiled to WebAssembly. It has no parser library. What the language can do is in [Script language](../parser/docs.md). This is how it does it.

<!-- figure: engine -->

### The five steps

1. **Read** (`parser_core`). `lexer.rs` cuts the text into words, `parser.rs` builds a tree by recursive descent. Each node keeps its `Span`, the place in the text.
2. **Check** (`check.rs`). Finds out for every calculation what it is, where it can be drawn, which symbols it needs and whether it looks back. The result is a `Plan`. Nearly all mistakes are found here, before anything is downloaded.
3. **Load** (`load.rs`). Gets what the plan needs. If anything looks back, prices start in 2015 and not at `from`, so that a 200-day average is right on the first day of the chart.
4. **Calculate** (`calc.rs`, `indicators.rs`). Each expression gives one number for every candle.
5. **Run** (`run.rs`). Runs the commands in order, and makes the results and the charts.

Only step 3 needs a browser, so the tests run everything else with invented prices.

### Values
An item is a set of lists with the same length: dates, open, high, low, close, volume, turnover and change. An expression gives a list of the same length, or one number.

- **Conditions are 1 and 0,** and a missing value is `NaN`. A filter keeps an item only if its last value is exactly 1, so a missing value never matches.
- **AND and OR know three states.** False AND missing is false, true OR missing is true. Everything else with a missing part is missing.
- **Dividing by zero** gives a missing value.
- **Indicators skip missing values:** they are calculated from the values that exist, and each result goes back to its place.

### Names with settings
`calm(n=13) = BBWP(n, 252) < 20` is not a function that runs. While checking, `calm(20)` gets the setting put in its place, and the result is an ordinary name whose text is `calm(20)`. So steps 3 to 5 don't know about settings, and the same use is calculated only once per item.

- **Saved indicators** are written in front of the script (`saved.rs`), only those that it uses, in the order in which they need each other. Names that the script defines itself go first. Places of mistakes are moved back, and a mistake in front of the script is reported as *In your indicator …*.
- **Limits** protect from definitions that grow without end: 1,000 uses with different settings, 300 characters in one, 40 inside each other.

### Candles
The source is daily. A longer candle has the first open, the highest high, the lowest low, the last close, and volume added up. Its date is the first day **of the calendar period**, not the first trading day. So weeks of two exchanges match, even if one of them was closed on Monday.

### Several symbols at once
- **A formula such as `KRKG / SBITOP`** keeps only the days that both have. Open, high, low and close are calculated separately, and the high and low are then widened so that the open and close fit between them. The high of such a ratio is therefore an estimate, because the highs of a day don't happen at the same moment.
- **A symbol inside a condition,** such as `close > MA(50, SBITOP)`, uses its newest value up to that date. Nothing from the future gets in.

### How indicators are calculated
*P* is the close, *t* the candle, *n* the length. All of them are in `indicators.rs`.

**MA and AVG** are the plain average, and **WMA** gives the newest candle the weight *n* and the oldest 1:

```math
\text{MA}_t = \frac{1}{n}\sum_{i=0}^{n-1} P_{t-i} \qquad \text{WMA}_t = \frac{2}{n(n+1)}\sum_{i=0}^{n-1} (n-i)\,P_{t-i}
```

**EMA** starts with the average of the first *n* prices, and then:

```math
\text{EMA}_t = \alpha P_t + (1-\alpha)\,\text{EMA}_{t-1}, \qquad \alpha = \frac{2}{n+1}
```

**Bollinger Bands** lie *k* standard deviations from the average. The deviation is divided by *n*, not by *n* − 1:

```math
\text{BB}_t = \text{MA}_t \pm k\,\sigma_t, \qquad \sigma_t = \sqrt{\frac{1}{n}\sum_{i=0}^{n-1}\left(P_{t-i}-\text{MA}_t\right)^2}
```

**BBWP** is the share of the last *L* band widths that were not larger than today's:

```math
w_t = \frac{2\sigma_t}{\text{MA}_t}, \qquad \text{BBWP}_t = 100 \cdot \frac{\#\{\,i < L : w_{t-i} \le w_t\,\}}{L}
```

With less history than *L*, it uses what there is.

**RSI** smooths gains *G* and losses *V* as Wilder did, so like an EMA with the weight 1/*n*. Without any loss it is 100:

```math
\text{RSI}_t = 100 - \frac{100}{1 + G_t / V_t}
```

**MACD** is the difference of two EMAs. The signal is an EMA of it, and the histogram the difference between them:

```math
\text{MACD}_t = \text{EMA}^{f}_t - \text{EMA}^{s}_t
```

**Stochastic.** *H* and *L* are the highest high and the lowest low of *n* candles. K is the average of this value, D the average of K:

```math
\text{raw}_t = 100 \cdot \frac{P_t - L_t}{H_t - L_t}
```

**ATR** is the true range with Wilder's smoothing:

```math
\text{TR}_t = \max(\text{high}_t, P_{t-1}) - \min(\text{low}_t, P_{t-1})
```

EMA, RSI, MACD and ATR depend on all earlier prices, so they can differ a little from other websites, which start on another day. After a few times *n* candles the difference is gone.

### What the website gets back
`evaluate_script_wasm` returns `matching_items` with their columns, `charts`, `notes` and `backtest`, which is there only after a strategy test. `check_script_wasm` returns `error`, `notes` and the `definitions` of a script, and `complete_script_wasm` the script with the saved indicators that it needs.

- **Ids have a fixed form:** `KRKG` is the price, `RSI_14_KRKG` a line, `KRKG_volume` the volume, `calm(13)_KRKG` an own indicator. The website finds lines by them.
- **Panels:** 0 is the price, 1 RSI, 2 BBWP, 3 MACD, 4 Stochastic, 5 ATR, 6 volume, 7 turnover. From 8 on are your own calculations.
- **A mistake** has `message`, `start`, `end` and `line`. The places count UTF-16 units, as JavaScript does.

### Strategy tests
`backtest.rs` goes through all days on which at least one company was traded. Every day has the same order: money comes in, signals and the choice of the period are read, sales, purchases, value in the evening.

- **The future can't get in.** Each company has the index of its newest *finished* candle, and decisions read only that one. A test checks that changing the prices after a day changes nothing before it.
- **Calculated once.** `rank`, `buy`, `sell` and `conditions` are lists for all candles, made before the first day. Only a `sell` with `gain` and the like is calculated again, after each purchase of that company.
- **Large jumps** in a company that the test owns, below 0.4 or above 2.5 times in a day, come back as `jumps`. They are usually mistakes in the prices.
- **The comparison** gets the same money on the same days, without fees.

The website (`BacktestResult.tsx`) calculates the rest from the daily values *V* and the money that came in *F*. The return doesn't depend on deposits:

```math
R = \prod_{t} \frac{V_t}{V_{t-1} + F_t} - 1
```

### In the browser
The engine runs in a Web Worker, so a slow script doesn't freeze the page. The worker keeps answers of the API for 5 minutes, so that another indicator doesn't load the prices again. New prices empty it. The engine gets the saved text itself and not a copy, because the copies of many scripts would fill the memory of the tab.

If the engine crashes, its memory can't be trusted any more. The worker is then replaced, and the scripts that were waiting run in the new one.

### Versions of the language
Until version 2, everything was calculated from left to right. `upgrade.ts` changes saved scripts once: the parser reads them by the old rules and adds the brackets that they need today. `script_version` is saved last, so an interrupted change starts over and does no harm.

## Portfolio

`frontend/src/lib/portfolio.ts` has all of it, and depends neither on React nor on the database. `track` goes through the days from the first entry on, and remembers the value, the money that came in, and the shares and cost of every company.

On one day, splits, deposits and interest go first, then purchases, dividends, sales, fees and withdrawals. On a day without a price, the last one counts.

### Cost and gain
The average price method. Buying adds to the cost *C*, selling *m* of *N* shares takes away the same part of it:

```math
C' = C \cdot \left(1 - \frac{m}{N}\right), \qquad \text{gain} = m \cdot p - \text{fees} - C \cdot \frac{m}{N}
```

### Return in percent
Time-weighted, so that deposits don't count. Each day, the gain without the new money *F* is:

```math
g_t = V_t - V_{t-1} - F_t
```

It is split into the gain on what you had in the morning, and the gain on what you bought that day, *b*. Otherwise a large purchase would distort the day:

```math
R = \prod_t \left(1 + \frac{g_t - b_t}{V_{t-1}}\right)\left(1 + \frac{b_t}{V_{t-1} + (g_t - b_t) + \max(0, F_t)}\right) - 1
```

If there was almost nothing in the morning, less than 1% of the new money, the gain is simply divided by everything that came in. Shares received for free count as money from outside. They add to the value, but not to the percentage.

### Yearly return on your money
Money-weighted. It is the rate *r* at which all deposits would have grown to today's value, where *y* is years until today. It is found by halving the interval between −99.99% and 1000%, a hundred times:

```math
\sum_i F_i\,(1+r)^{y_i} = V_{\text{today}}
```

### Ups and downs
The standard deviation of the daily logarithmic returns, for 252 trading days. It needs at least 20 days:

```math
\sigma_{\text{year}} = \sqrt{252} \cdot \text{sd}\left(\ln\frac{1+R_t}{1+R_{t-1}}\right)
```

### Owners
`scripts/owners.json` has the owners of each company, taken by hand from its yearly report, because every report writes them differently. Each entry has a date, a source and a kind, such as `state` or `account`. `services/owners.ts` reads the file and adds announcements about voting rights that came after the date. `lib/owners.ts` works out the rest up to 100%, the sums by kind and who decides:

```math
\text{votes}_i = \frac{\text{share}_i}{100\% - \text{own shares}}
```

The chat of a company and the lookup `company` get the same list.

### The business of the portfolio
`portfolioBusiness.ts` works only in the fundamentals focus, with the numbers that `useCompanyNews` has already loaded. The user's part of a total, such as debt or sales, is the number of shares owned divided by all shares without those of the company itself. Every ratio adds up both sides only over companies for which both are known.

`expected` makes the list of dividends. An announced one whose first day without it has passed counts for the shares owned the day before that, also if they were sold later. One of the last 365 days is repeated a year later, unless an announced one is at most 120 days away from it. The chat of the portfolio gets the same numbers from `facts.ts`, without amounts when they are hidden.

## Security

The app is made for one person on a home network, and **has no login**. Anyone who can reach port 3000 can read and change everything.

- The backend listens only on `127.0.0.1`. Other devices reach it only through the website.
- It sends no CORS headers, so other websites open in your browser can't read the data.
- All values in SQL are parameters.
- Logos come from other websites, so they are sent with a `Content-Security-Policy` that lets nothing in them run.
- A script can only calculate. It can't read files or send anything.
- The AI only writes text. It can't run anything, and sees only what you write, the script in the editor and what it looks up, which can be your portfolio. If a model of Ollama runs in its cloud, the chat says so.
- No personal data is sent out. Requests to the exchanges and to Yahoo have only a symbol and dates, and logos are downloaded like any web page.

## Changing the app

The website shows changes by itself. The backend has to be started again. After a change in `globals.css`, delete `frontend/.next` if the page still looks the old way.

### Checking

```text
cd frontend && npx tsc --noEmit
cd backend && npx tsc --noEmit
cd parser/parser_core && cargo test
cd parser/evaluator_core && cargo test
```

Only the engine has automatic tests. The website and the backend have only the type check.

### Building the engine
After a change in `parser`, build it and add the result to git:

```text
cd parser/evaluator_core
wasm-pack build --target web --out-dir ../../frontend/public/wasm
git checkout ../../frontend/public/wasm/package.json
```

### Common changes

| What | Where |
| --- | --- |
| A new company | Its ISIN in `scripts/config.js`, then `node sync.js` in `scripts`. The next start imports it |
| A split | `SPLITS` in `priceStore.ts`. The next start corrects the prices that are already saved |
| A new ISIN after a split | `NEW_ISINS` in `priceStore.ts`, and the new number of shares in `scripts/metadata_stocks` |
| A past dividend or result | `scripts/reported.json`. The next start takes it over |
| A past yearly statement | `scripts/fundamentals.json`, the same way |
| A name under which a company hides a main number | `FIRST`, `REVENUE` or `DEBT` in `helpers/fundamentals.ts` |
| An indicator | `indicators.rs`, `FUNCTIONS` in `words.rs`, `indicator()` in `calc.rs`. For the menu also `INDICATORS` in `script.ts` |
| A word such as `volume` | `FIELDS` in `words.rs`, `field()` in `calc.rs` |
| What the editor suggests for a word | `words.ts`, and its Slovenian text in `sl.ts` |
| A message of the engine | Its translation in `SL_ERRORS` in `sl.ts` |
| A text on the page | `sl.ts`, English and Slovenian |
| A theme | `THEMES` in `theme.ts` |
| A table or column | `sql/schema.sql`, with `IF NOT EXISTS` |
| What the AI knows about the language | `rules` in `lib/ai.ts`. New functions and words come from `words.ts` by themselves |
| What the AI can look up | `look` in `lib/facts.ts`, and a line in `rules` |
| A script in the library | `library.ts`, and its Slovenian texts in `sl.ts` |
| These pages | `docs` and `parser/docs.md`. The headings become the menu |

## Known limits

- **The AI can misunderstand** a question or a number. The smaller the model, the more often.
- **Companies that left the exchange are missing.** Screens in the past see only those that are listed today, so the results look better than they really were.
- **Strategy tests trade at the opening price,** as if an order never moved it. They only warn when it is large for that day.
- **Dividends are not in the prices,** so charts fall on the ex-date, and strategy tests don't count them as gain.
- **Not every company has dividends and results.** Some publish no readable report, and on the page of Ljubljana a dividend can be missed if two come between two checks.
- **Corrected reports are not noticed.** The first published number stays.
- **Yearly statements start with 2019 to 2021.** Older reports have no marks. Of the 34 companies in Zagreb, 14 publish none that the app can read.
- **The number of shares is today's,** so `market_cap` in the past is an estimate.
- **Prices are only daily.** What happened during a day is not known.
- **Only one person at a time.** Two open pages overwrite each other's settings, and the last one wins.
- **The sources make no promises.** They can change without notice. What is saved stays.
