# Script language

Scripts answer questions such as "which Slovenian companies are in an uptrend, but not expensive right now?" in one or two lines. You write what you want to see, and the app goes through every company for you.

<!-- figure: pipeline -->

## Your first script

Open **Script** below the chart, or press **Run here** under any example on this page. We start small and add one thing at a time.

**1. Filter.** Which companies have an RSI above 50? The RSI goes from 0 to 100 and tells how strongly the price has been rising lately.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 50])
```

**2. Sort.** Add `&` and the next command. It works on what the first one found: the strongest on top, and only five of them.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 50])
  & SORT(property=RSI(14), dir=desc, limit=5)
```

**3. Chart.** Draw those five on one chart. With `rebase=100` each line starts at 100, so you see at once who gained the most.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 50])
  & SORT(property=RSI(14), dir=desc, limit=5)
  & CHART(from=2025-01-01, rebase=100)
```

That is the whole idea. Everything else on this page is more things to put in the same places.

## How to write a script

```text
COMMAND(name=value, name=value) & COMMAND(name=value)
```

- **Commands** are `FILTER`, `SORT`, `GROUP` and `CHART`, always in capitals. `&` joins them, and each one works on what the one before it left.
- **The first command needs `items=[...]`**, so that there is something to work on. The others don't.
- **`CHART` comes last**, if you use it. Without it you get a table under **Results**.
- **Square brackets** go around `items` and `conditions`, round ones around the settings of a command or an indicator.
- **Names of your own** go in quotes: `"Bull trend"`. Symbols such as `KRKG` don't.
- **Numbers** have a decimal point and no separators: `0.5`, `1000000000`.
- **Spaces and new lines** mean nothing. Use them to keep a script readable.

The editor helps while you type:

- **A list of what fits here** opens by itself: commands, settings, symbols, indicators and your own names, each with a short explanation. `↑` `↓` choose, `Enter` or `Tab` writes it, `Esc` closes the list. `Ctrl` + `Space` opens it whenever you want. On a phone, tap.
- **The line below the script** explains the word at the cursor.
- **Rest the mouse on a symbol** such as `KRKG` to see a card with its name, price, changes and main numbers. A click on the card opens the company in a new tab. Without a mouse, put the cursor in the symbol: the line below has the link.
- **Mistakes are underlined** in red shortly after you stop typing, before you run anything. The line below says what is wrong.

If you would rather describe what you want in your own words, [the AI](../docs/guide.md#ai-chat) writes the script.

Press `Shift` + `Enter` to run a script. The **Script library** in the script panel has about 80 ready ones, with search and an explanation of each. **Save** puts your script there too, under **My scripts**. It can also [tell you when its list changes](../docs/guide.md#news-from-your-scripts), fill [a list of companies](../docs/guide.md#lists-and-saved-charts), or be [a report](../docs/guide.md#reading-the-page) on the portfolio page.

> [!TIP]
> The chart writes scripts too. Choose a company, candles and indicators with the menus, then open **Script** to see the same chart as a script. Change it and run it, and the menus follow.

## Recipes

Copy one and change the numbers.

### Find companies

**Uptrend.** The short average is above the long one, and the price is above both.

```dsl
FILTER(items=[stocks], conditions=[MA(36) > MA(58) AND price > MA(36)])
  & SORT(property=market_cap, dir=desc)
```

**A dip in an uptrend.** The long trend is up, but the last weeks were weak.

```dsl
FILTER(items=[stocks], conditions=[MA(50) > MA(200) AND RSI(14) < 45])
  & SORT(property=RSI(14), dir=asc)
```

**Sold heavily.** The RSI is below 30, the lowest first.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) < 30])
  & SORT(property=RSI(14), dir=asc)
```

**Quiet before a move.** Volatility is among the lowest fifth of the last year. Big moves often start from such calm, in either direction.

```dsl
FILTER(items=[stocks], conditions=[BBWP(13, 252) < 20])
  & SORT(property=BBWP(13, 252), dir=asc)
```

**Large and Slovenian.** A market cap of more than half a billion euros.

```dsl
FILTER(items=[stocks], conditions=[country = si AND market_cap > 500000000])
  & SORT(property=market_cap, dir=desc)
```

**Cheap, and pays a good dividend.** The price is less than twelve times the earnings, and the dividend more than 3% of the price. See [Dividends and results](#dividends-and-results).

```dsl
FILTER(items=[stocks], conditions=[pe < 12 AND dividend_yield > 3])
  & SORT(property=dividend_yield, dir=desc)
```

**Today's biggest movers.** More than 1% in either direction.

```dsl
FILTER(items=[stocks], conditions=[change > 1 OR change < -1])
  & SORT(property=change, dir=desc)
```

### Rank companies

**Furthest above the 200-day average.** 1.10 means 10% above the average.

```dsl
SORT(items=[stocks], property=close / MA(200), dir=desc, limit=10)
```

**The weakest of the largest.** First the 15 largest companies, then only the weak ones among them. The order of the commands matters.

```dsl
SORT(items=[stocks], property=market_cap, dir=desc, limit=15)
  & FILTER(conditions=[RSI(14) < 45])
```

**Split into groups.** Every company in an uptrend or a downtrend, in two tables.

```dsl
FILTER(items=[stocks], conditions=[price > 0])
  & GROUP(conditions=[MA(36) > MA(58)], name="Uptrend")
  & GROUP(conditions=[MA(36) <= MA(58)], name="Downtrend")
```

### Your own companies

`portfolio` stands for what you own now, from the **Portfolio** page.

**What is losing its trend?**

```dsl
FILTER(items=[portfolio], conditions=[MA(36) < MA(58)])
  & SORT(property=change, dir=asc)
```

**How have they done together with the index?** `prev` means "what we have so far".

```dsl
FILTER(items=[portfolio], conditions=[price > 0])
  & CHART(items=[prev, SBITOP], from=2025-01-01, rebase=100)
```

### Charts

**Is it beating the market?** The line rises when Krka does better than the index, also when both fall. Indicators work on such a ratio too.

```dsl
CHART(items=[KRKG / SBITOP, MA(50)], timeframe=1w)
```

**Your own index.** The average of three companies.

```dsl
CHART(items=[(KRKG + PETG + NLBR) / 3], from=2024-01-01)
```

**Stocks or gold?**

```dsl
CHART(items=[GOLD, SILVER, SBITOP], from=2024-01-01, rebase=100)
```

### Look back in time

**What would this screen have found then?** `to` stops the clock: all indicators are calculated as if it were that day. `close` is the price of that day too.

```dsl
FILTER(items=[stocks], conditions=[close > MA(200) AND RSI(14) > 60], to=2025-06-30)
  & SORT(property=RSI(14), dir=desc)
```

**The long view.** With weekly candles `RSI(14)` covers 14 weeks, not 14 days.

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > 60], timeframe=1w)
  & SORT(property=RSI(14), dir=desc)
```

## Commands

### FILTER
Keeps the items that meet the conditions.

| Setting | What it is |
| --- | --- |
| `items` | Where to look. Needed when it is the first command |
| `conditions` | What must be true, see [Conditions](#conditions). Always needed |

Everything that the conditions compare gets its own column in the results. You can use several filters one after another, which is the same as joining their conditions with `AND`.

### SORT
Puts the items in order, and can keep only the first few.

| Setting | What it is |
| --- | --- |
| `property` | What to sort by. Always needed |
| `dir` | `asc` starts with the lowest, which is the default. `desc` starts with the highest |
| `limit` | How many to keep |

You can sort by:
- data: `market_cap`, `price`, `change`, `volume`, `gain` and everything else under [Conditions](#conditions)
- an indicator: `RSI(14)`
- a calculation: `MA(36) / MA(58)`

### GROUP
Gives a name to the items that meet the conditions. Nothing is removed.

| Setting | What it is |
| --- | --- |
| `conditions` | Who belongs to the group. Always needed |
| `name` | Its name in quotes. Always needed |

The results are shown group by group. To draw only one group, put its name in the chart:

```dsl
FILTER(items=[stocks], conditions=[country = si])
  & GROUP(conditions=[MA(36) > MA(58)], name="Uptrend")
  & CHART(items=["Uptrend"], from=2024-01-01, rebase=100)
```

Make groups that don't overlap. A company that fits two of them is listed only under the last one.

### CHART
Draws the items. All its settings can be left out.

| Setting | What it is | Without it |
| --- | --- | --- |
| `items` | What to draw, with indicators | The results so far |
| `from` | First day, such as `2024-01-01`, or how far back, such as `3y` or `6m` | 2015-01-01 |
| `to` | Last day, or `today` | Today |
| `timeframe` | Length of one candle | `1d` |
| `rebase` | Every line starts at this number | Real prices |

- **One item** is drawn with candles. **Several** become lines, with the change in percent since the first visible day.
- **Indicators belong to the items before them.** In `[KRKG, RSI(14), PETG]` only Krka gets an RSI.
- **An indicator of something else** takes its symbol at the end: `RSI(14, SBITOP)`. That item is drawn too.
- **Calculations** can be drawn as well: `HIGHEST(high, 252)` lies on the price, `close / MA(200)` gets a panel of its own.

```dsl
CHART(items=[KRKG, MA(50), MA(200), RSI(14)], from=2023-01-01, timeframe=1w)
```

> [!WARNING]
> `from`, `to` and `timeframe` count for the **whole script**, also for the filter before the chart.

### BACKTEST
Tests a strategy on the past. It has a [chapter of its own](#testing-a-strategy).

## Items

What can stand in `items=[...]`, separated by commas:

| You write | You get |
| --- | --- |
| `stocks` | Every company |
| `indexes` | Every index |
| `all` | Companies and indexes |
| `portfolio` | The companies, gold and silver you own now |
| `KRKG`, `SBITOP` | One company or index. Find its symbol with the search |
| `GOLD`, `SILVER` | Gold and silver in euros. They are not part of `stocks` or `all` |
| `KRKG / SBITOP` | A calculation, see [Calculations](#calculations) |
| `prev` | The results so far, to add something to them. Only in `CHART` |
| `"Uptrend"` | A group. Only in `CHART` |

## Conditions

A condition compares two things. Each can be a number, an indicator, a [calculation](#calculations) or one of these:

| Word | Meaning |
| --- | --- |
| `close`, `price` | Last price in euros, or the value of an index |
| `open`, `high`, `low` | First, highest and lowest price of the candle |
| `volume`, `turnover` | How many shares were traded, and for how many euros |
| `change` | Change on the last day, in %. `-2` is a fall of 2% |
| `market_cap` | Value of the whole company in euros |
| `quantity` | Number of its shares |
| `pe` | Price divided by the earnings per share |
| `eps` | Earnings per share of the last published year, in euros |
| `dividend_yield` | Dividends of a year, in % of the price |
| `revenue`, `roe`, `debt`, `pb` … | From the yearly reports, see [Yearly reports](#yearly-reports) |
| `country` | `country = si` for Slovenia, `country = hr` for Croatia |
| `symbol`, `name`, `sector` | Texts, compared with a text in quotes: `symbol = "KRKG"` |
| `isin`, `mic`, `sector_id` | Codes of the share, the exchange and the sector, also in quotes: `mic = "XLJU"` |

And from your portfolio:

| Word | Meaning |
| --- | --- |
| `owned` | How many shares you own, 0 for none |
| `average_price` | What you paid on average for one |
| `gain` | Your gain in %, against the average price |
| `share` | How many % of your portfolio it is |
| `days_held` | How many days you have owned it |

Compare with `>`, `<`, `>=`, `<=`, `=` and `!=` (not equal).

Join conditions with `AND` (both must be true) and `OR` (one is enough). `NOT` turns a condition around. A comma between two conditions is the same as `AND`.

> [!WARNING]
> `AND` goes before `OR`, as `*` goes before `+`. Use brackets when you mean it the other way:
> `(RSI(14) < 30 OR RSI(14) > 70) AND country = si`

```dsl
FILTER(items=[stocks], conditions=[(RSI(14) < 30 OR RSI(14) > 70) AND country = si])
```

**What do I own that lost more than 10% and is falling?**

```dsl
FILTER(items=[portfolio], conditions=[gain < -10 AND MA(36) < MA(58)])
  & SORT(property=gain, dir=asc)
```

## Calculations

Calculate with `+`, `-`, `*`, `/` and brackets, in every place: in conditions, in `SORT`, in `items` and in names. As in school, `*` and `/` go before `+` and `-`.

| You write | What it tells |
| --- | --- |
| `KRKG / SBITOP` | How a company does against the market |
| `GOLD / SILVER` | How many times more gold costs than silver |
| `(KRKG + PETG) / 2` | The average of two prices |
| `MA(36) / MA(58)` | Strength of a trend. Above 1 it is up |
| `(close / MA(200) - 1) * 100` | How many % the price is above its long average |
| `MA(20) - 2 * ATR(14)` | A line that lies two usual daily moves below the average |

With symbols you get **a new item** that you can chart or screen: `KRKG / SBITOP`. Without symbols, the calculation is done **for each item**, and a chart draws it as a line of the items before it.

### Earlier values
A number in square brackets looks back: `close[1]` is the close one candle ago, `MA(50)[20]` is the average as it was 20 candles ago.

**Rising for three days in a row:**

```dsl
FILTER(items=[stocks], conditions=[close > close[1] AND close[1] > close[2] AND close[2] > close[3]])
```

### The last candles together

| Function | What it gives |
| --- | --- |
| `AVG(volume, 20)` | Average of the last 20 |
| `SUM(volume, 20)` | Sum of the last 20 |
| `HIGHEST(high, 252)` | The highest of the last 252, today included |
| `LOWEST(low, 252)` | The lowest of the last 252, today included |
| `CHANGE(close, 20)` | Change over 20 candles, in % |
| `COUNT(close > open, 10)` | On how many of the last 10 the condition was true |
| `SINCE(close < MA(200))` | How many candles ago the condition was last true, 0 for today |
| `CROSSES_ABOVE(MA(50), MA(200))` | True on the day when the first rises above the second |
| `CROSSES_BELOW(close, MA(200))` | True on the day when the first falls below the second |
| `MAX(open, close)`, `MIN(open, close)` | The larger or the smaller one |
| `ABS(change)` | The same number without its minus |

The other indicators can work with something else than the close too: `MA(volume, 50)`, `RSI(volume, 14)`. Only `ATR`, `STOCHK` and `STOCHD` need whole candles.

**A new high of the year, with at least twice the usual trading.** `[1]` leaves today out, so that today can be higher:

```dsl
FILTER(items=[stocks], conditions=[close > HIGHEST(high, 252)[1] AND volume > 2 * AVG(volume, 20)[1]])
```

**A golden cross in the last month:**

```dsl
FILTER(items=[stocks], conditions=[SINCE(CROSSES_ABOVE(MA(50), MA(200))) <= 21 AND MA(50) > MA(200)])
```

### Dividends and results

```math
\text{pe} = \frac{\text{close}}{\text{eps}}
\qquad
\text{dividend\_yield} = \frac{\text{dividends of a year}}{\text{close}} \cdot 100
```

A `pe` of 10 means that the price is ten years of today's earnings. A `dividend_yield` of 4 means 4 euros a year for every 100 euros in shares, before tax.

**Each number counts only from the day it was public.** On 1 March 2024 a script sees the results of Krka for 2022, because those for 2023 came out in April. So a strategy test can't know them too early either. A dividend counts from its ex-date, the first day when a buyer no longer gets it.

Compare a company with its own past:

```dsl
CHART(items=[KRKG, pe, dividend_yield], from=2020-01-01, timeframe=1w)
```

Sometimes there is no number, and then no condition is met:

- **`pe` after a loss.** `eps` is then negative, so `eps < 0` finds companies with a loss.
- **Before the first known number,** and for companies without a source. You can [type them in](../docs/guide.md#dividends-and-company-results).
- **`eps` and `pe` when the last results are older than 18 months.**

A `dividend_yield` of 0 is a real number: the company paid nothing in the last 13 months.

> [!WARNING]
> A very low `pe` or a very high yield is often a one-time event, such as a sale of property or a special dividend. Look at the years before it.

### Yearly reports

These are the same numbers as in the window **Fundamentals**, for the last year that was published:

| Word | Meaning |
| --- | --- |
| `pb`, `ps` | Market value divided by the equity, or by the revenue |
| `ev_ebitda` | Market value with the net debt, divided by EBITDA |
| `fcf_yield` | Free cash flow, in % of the market value |
| `payout` | Dividends of a year, in % of the earnings |
| `revenue`, `ebitda`, `net_profit`, `free_cash_flow` | What the company earned in the year, in euros |
| `revenue_growth`, `profit_growth` | Change from the year before, in % |
| `operating_margin`, `net_margin` | Profit from operations, or net profit, in % of the revenue |
| `roe`, `roa` | Net profit, in % of the equity or of all assets |
| `assets`, `equity`, `cash`, `debt`, `net_debt` | What the company has and owes, in euros |
| `net_debt_ebitda` | Years in which the business could pay its net debt |
| `equity_ratio` | Equity, in % of all assets |
| `current_ratio` | What turns into money within a year, divided by what has to be paid in it |

```math
\text{pb} = \frac{\text{close} \cdot \text{shares}}{\text{equity}}
\qquad
\text{ev\_ebitda} = \frac{\text{close} \cdot \text{shares} + \text{net\_debt} + \text{others’ equity}}{\text{ebitda}}
\qquad
\text{roe} = \frac{\text{net\_profit}}{\text{equity}} \cdot 100
\qquad
\text{payout} = \frac{\text{dividends of a year}}{\text{eps}} \cdot 100
```

```dsl
# profitable, not expensive, and with little debt
FILTER(items=[stocks], conditions=[roe > 12 AND pe < 15 AND net_debt_ebitda < 2])
  & SORT(property=roe, dir=desc)
```

```dsl
# the price next to sales and profit
CHART(items=[KRKG, revenue, net_profit], from=2022-01-01, timeframe=1w)
```

- **A year counts from the day its report came out,** and until the next one, but for at most 18 months. So the lines on a chart move in steps, in spring. In `pb` and the others with a price, the price still changes every day.
- **The first reports are from 2022,** for a few companies from 2019. A strategy test that starts earlier buys nothing until then.
- **Money is in whole euros:** `revenue > 100000000` is more than 100 million.
- **Banks and insurers** have no `debt`, `net_debt`, `ebitda`, `ps` or `free_cash_flow`, and banks no `net_margin`. Compare them by `pe`, `pb`, `roe` and `equity_ratio`.
- **No number means that no condition is met.** So `net_debt_ebitda < 2` leaves out banks, and companies without a report. Growth is empty when one of the two years had a loss.
- **Your corrections count too.** A year that you typed in without a report counts from the day of its results, or from 30 April of the next year.
- **Your own names go first.** If your script has `debt = ...`, or you saved an indicator with such a name, that is what `debt` means.

## Names

Give a calculation a name above the commands, and use the name below. The script gets shorter, every number stands in one place, and the results get a column with your name.

```dsl
# strong companies that are taking a break
trend = MA(50) / MA(200)
dip   = (close / HIGHEST(high, 20) - 1) * 100

FILTER(items=[stocks], conditions=[trend > 1 AND dip < -3])   # at least 3% below the high
  & SORT(property=trend, dir=desc)
```

- A name can stand for a number (`n = 50`, then `MA(n)`), a calculation, a whole condition (`calm = BBWP(13, 252) < 20`), a list of items (`mine = [KRKG, PETG]`) or a date.
- A name can use the names above it.
- Use letters, digits and `_`. Words that the language already knows can't be names, apart from those of the [yearly reports](#yearly-reports).
- Everything after `#` is a comment for people. The script ignores it.

## Your own indicators

A name can also have settings, in brackets. Then it works like `RSI(14)`: the same calculation with different numbers.

```dsl
calm(n) = BBWP(n, 252) < 20
strength(short, long) = (MA(short) / MA(long) - 1) * 100

FILTER(items=[stocks], conditions=[calm(13) AND strength(50, 200) > 0])
  & SORT(property=strength(50, 200), dir=desc)
```

- **A usual number** goes after `=`, as in `calm(n=13) = ...`. Then `calm` alone means `calm(13)`.
- **A setting can be anything,** not only a number: `above(what, n) = what > AVG(what, n)` works as `above(volume, 20)`.
- **One can use another** that stands above it. None can use itself.
- **Inside,** the settings go first. If the script has another `n`, it stays as it is.

### Saving them
Saved indicators work in every script, without writing them again. There are two ways:

- **From the chart:** open the menu of indicators and press **New indicator**. Write the calculation, and **Save and add to the chart**.
- **From a script:** press **Save** above the script and choose *Save calm as an indicator*.

They are under **My indicators** in the menu, with their settings and color, like all others. The pencil changes or deletes them. A change counts everywhere at once: on the chart, in saved charts and in saved scripts.

> [!NOTE]
> The menu draws only what has a value for every candle and a usual number for every setting. Others say *only in scripts*, and work there.

A condition is drawn as a line of its own: 1 where it is true, 0 where it is not.

### Sharing
**Copy** above the script copies it together with your own indicators that it uses, so it also works for somebody who doesn't have them. They paste it in the editor and run it. To keep an indicator, they use **Save**.

If a script defines a name that you have saved too, the one in the script counts there. Yours doesn't change.

## Indicators

The first number is usually the length in candles. A short length reacts quickly and gives more false signals, a long one is calm and late. The examples below are drawn with invented prices.

An indicator looks at the past. It describes what the price did, and does not know what it will do.

### Moving averages
**MA, EMA, WMA.** The average price of the last candles, which hides the daily noise and shows the trend.

<!-- figure: averages -->

- The price above its average: the trend is up. Below: down.
- A short average above a long one confirms the trend, as in `MA(50) > MA(200)`.
- `MA` counts all days equally. `WMA` and `EMA` give more weight to the latest ones, so they turn sooner.

```math
\mathrm{MA}_n = \frac{C_1 + C_2 + \dots + C_n}{n} \qquad \mathrm{EMA}_{\text{today}} = \alpha\, C_{\text{today}} + (1-\alpha)\,\mathrm{EMA}_{\text{yesterday}}, \quad \alpha = \frac{2}{n+1}
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `MA(50)`, `EMA(50)`, `WMA(50)` | length | 50 candles |

```dsl
CHART(items=[KRKG, MA(50), MA(200)], from=2022-01-01)
```

### Bollinger Bands
**BBUP, BBMID, BBLOW.** A moving average with a band above and below it. The bands are wide in restless times and narrow in quiet ones.

<!-- figure: bollinger -->

- Near the upper band the price is high compared to the last weeks, near the lower one it is low.
- Touching a band is not a signal by itself: in a strong trend the price can follow it for weeks.
- Bands that come close together mean calm, see [BBWP](#volatility-rank).

```math
\text{band} = \mathrm{MA}_n \pm d \cdot \sigma_n
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `BBUP(20, 2)`, `BBMID(20, 2)`, `BBLOW(20, 2)` | length, width in standard deviations | 20 candles |

**Below the lower band:**

```dsl
FILTER(items=[stocks], conditions=[price < BBLOW(20, 2)])
```

### RSI
**RSI, RSIMA.** Compares the rises of the last candles with the falls, on a scale from 0 to 100.

<!-- figure: rsi -->

- Above 70 the price has risen fast ("overbought"), below 30 it has fallen fast ("oversold").
- In a strong uptrend the RSI can stay above 50 for months, so a fall to 40 or 45 is already a dip.
- `RSIMA` is its average: smoother, and the RSI crossing it shows a change of pace.

```math
\mathrm{RSI} = 100 - \frac{100}{1 + \dfrac{\text{average rise}}{\text{average fall}}}
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `RSI(14)` | length | 15 candles |
| `RSIMA(14, 14)` | RSI length, length of the average | 28 candles |

```dsl
FILTER(items=[stocks], conditions=[RSI(14) > RSIMA(14, 14) AND RSI(14) < 50])
```

### MACD
**MACD, MACDSIGNAL, MACDHIST.** The distance between a fast and a slow average, in euros. It shows whether a trend gains or loses strength.

<!-- figure: macd -->

- The MACD above 0: the trend is up. The MACD above its signal line: it gets stronger.
- The histogram is the distance between the two, so it is above 0 in the same moments.
- Don't compare companies by it: 1 € is a lot for a cheap share and little for an expensive one.

```math
\mathrm{MACD} = \mathrm{EMA}_{12} - \mathrm{EMA}_{26} \qquad \mathrm{signal} = \mathrm{EMA}_{9}(\mathrm{MACD}) \qquad \mathrm{histogram} = \mathrm{MACD} - \mathrm{signal}
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `MACD(12, 26)` | fast, slow | 26 candles |
| `MACDSIGNAL(12, 26, 9)`, `MACDHIST(12, 26, 9)` | fast, slow, signal | 34 candles |

**Still below zero, but turning up:**

```dsl
FILTER(items=[stocks], conditions=[MACD(12, 26) < 0 AND MACDHIST(12, 26, 9) > 0])
```

### Stochastic
**STOCHK, STOCHD.** Where the price is between the lowest and the highest one of the last candles: 0 at the bottom, 100 at the top.

<!-- figure: stochastic -->

- Above 80 it is near the top of its recent range, below 20 near the bottom.
- It works best when a price moves sideways. In a trend it stays at one end.
- `STOCHD` is the average of `STOCHK`.

```math
\%K = 100 \cdot \frac{C - L_n}{H_n - L_n}
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `STOCHK(14, 3)` | length, smoothing | 16 candles |
| `STOCHD(14, 3, 3)` | length, smoothing, length of the average | 18 candles |

```dsl
FILTER(items=[stocks], conditions=[STOCHK(14, 3) < 20 AND price > MA(200)])
```

### Volatility rank
**BBWP, BBWPMA.** How restless the price is now, compared with its own past. 5 means that it was this calm or calmer on only 5% of the days in the last year.

<!-- figure: bbwp -->

- Below 20: unusual calm, often before a bigger move. It doesn't say in which direction.
- Above 80: a storm, which usually calms down.
- Every company is compared with itself, so you can rank a quiet one against a wild one.

```math
\mathrm{BBWP} = 100 \cdot \frac{\text{days with narrower or equal bands}}{\text{all days of the lookback}}
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `BBWP(13, 252)` | band length, lookback | 264 candles for the full lookback. With fewer it uses what there is |
| `BBWPMA(13, 252, 5)` | band length, lookback, length of the average | 268 candles |

```dsl
SORT(items=[stocks], property=BBWP(13, 252), dir=asc, limit=10)
```

### ATR
**ATR.** How much the price usually moves in one candle, in euros. Useful for deciding how much room to give a position.

<!-- figure: atr -->

- An ATR of 2 means that the price moves about 2 € a day.
- Divide it by the price to compare companies, as below: 0.03 is a usual daily range of 3%.

```math
\text{range} = \max(H, C_{\text{yesterday}}) - \min(L, C_{\text{yesterday}}) \qquad \mathrm{ATR}_n = \text{smoothed average of the last } n \text{ ranges}
```

| Function | Numbers | Needs |
| --- | --- | --- |
| `ATR(14)` | length | 15 candles |

**The wildest companies:**

```dsl
SORT(items=[stocks], property=ATR(14) / close, dir=desc, limit=10)
```

### Without numbers
You can leave the numbers out: `RSI()` is `RSI(14)`, `BBWP()` is `BBWP(13, 252)`, and the others use the numbers in the tables above. The averages are the exception: `MA()`, `EMA()` and `WMA()` use 14. Writing the numbers is clearer.

## Time

### Length of a candle
`timeframe` is a number with a letter: `d` day, `w` week, `m` month, `y` year. So `1d`, `1w`, `2w`, `1m`, `3m` and `1y` all work. There is one price a day, so nothing shorter exists.

It changes what the indicators mean. `MA(50)` is 50 days with `1d`, and almost a year with `1w`.

### A date in the past
With `to` you see what a script would have found on that day. `to`, `from` and `timeframe` go in `CHART`, or in the first command when you don't draw anything.

Everything with a price goes back to that day. What doesn't: the number of shares in `market_cap`, your portfolio, and the **Price** and **Change** columns of the results, which always show the latest ones.

### Too few prices
An indicator looks back before `from` by itself, so `MA(200)` has a value on the first day of even a short chart.

A company that was listed a month ago still has no `MA(200)`. Such a **missing value never meets a condition**, not `< 100`, not `> 100` and not `!= 100`. In the results it is shown as –, and `SORT` puts it last in both directions.

## Testing a strategy

`BACKTEST` goes through the past day by day, buys and sells by your rules, and shows what would have happened to your money. It is always the only command in the script, but names may stand before it.

There are three kinds of strategies.

### The best of the market
```dsl
BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m,
  from=2018-01-01, against=SBITOP)
```

Every month it owns the five companies that are the furthest above their 200-day average. Those that fall out of the first five are sold, and new ones are bought with that money.

### Signals
```dsl
BACKTEST(items=[stocks],
  buy=[CROSSES_ABOVE(MA(50), MA(200))],
  sell=[CROSSES_BELOW(MA(50), MA(200)) OR gain < -15],
  hold=5, from=2018-01-01, against=SBITOP)
```

A company is bought when all conditions in `buy` are true, and sold when all in `sell` are. That is why the end of the trend and the loss of 15% are joined with `OR` here. They are checked after every candle. A purchase that comes when all places are taken is skipped.

### A little every month
```dsl
BACKTEST(items=[stocks], rank=RSI(14), dir=asc,
  add=300, every=1m, from=2021-01-01, against=SBITOP)
```

Every month, 300 € go into the one company with the lowest RSI. Nothing is sold. Without `rank`, the company that you own the least of gets the money.

### Settings

| Setting | What it is | Without it |
| --- | --- | --- |
| `items` | What may be bought: companies, gold and silver | It has to be there |
| `conditions` | Only companies that meet them may be bought | All may be |
| `rank` | A number that says which company goes first | |
| `dir` | `desc`: the highest number first, `asc`: the lowest | `desc` |
| `buy`, `sell` | Conditions for buying and selling. `sell` works with every strategy | |
| `hold` | How many companies to own at once | 5 |
| `every` | How often to choose again and add money: `1w`, `1m`, `3m`, `1y` | `1m` |
| `cash` | Euros at the start | 10000, or 0 with `add` |
| `add` | Euros added every time | 0 |
| `against` | An index or a company to compare with | All companies of the test in equal parts |
| `from`, `to` | First and last day | From the first day with a result until today |
| `timeframe` | Length of the candles for the calculations | `1d` |

In `sell`, `gain` (in percent), `days_held`, `average_price` and `owned` are about the shares of the test, not about your portfolio.

### How it trades

- **It never knows the future.** In the morning it decides with the candles that finished before that day, and trades at that day's opening price.
- **Only whole shares,** and only when the company is really traded. Otherwise the order waits for the next day with a trade. A company without a trade for more than 30 days is not bought.
- **Sales go first,** so their money can be used for purchases on the same day. The money is divided equally between the free places.
- **What is bought stays as it is.** A company that grew large is not trimmed to an equal part.
- **Broker fees** come from **Settings**: percent of the trade but at least the minimum, and a fee every month. Without them, the results are too good.

### Reading the results

- **Return** ignores when money was added, so it can be compared with an index. **Yearly return on the money** is there with `add`, and counts when it came.
- **Biggest fall** is from a high to the lowest point after it. Ask yourself if you would have kept going.
- **Part of the day's trading** shows if a trade was possible at all. When you would need more than a tenth of all shares traded that day, the real price would have been worse.
- **Few sales mean little.** With fewer than 30, luck decides.

> [!WARNING]
> Companies that left the exchange are missing, and many of them did badly. So every test looks better than it would have been. Dividends are missing too. Indexes ending in `TR` include them, so against those the strategy looks worse than it was.

> [!TIP]
> Change a number a little, for example `MA(200)` to `MA(180)`. If the result falls apart, the strategy only fits the past by chance.

## When something goes wrong

The message shows the line with the mistake, and the wrong part is underlined. Click it to jump there in the script. The most common ones:

| Message | What to do |
| --- | --- |
| *Can't read the script at: …* | The mistake is at the underlined place or just before it. Look for a missing comma |
| *The script ends too early, is a bracket missing?* | Close every `(` and `[` |
| *The first command needs items=[...]* | Say where to start, for example `items=[stocks]` |
| *There is no stock or index with the symbol X* | Find the right symbol with the search |
| *Unknown word: X* | A typing mistake, or a name that you have not given yet |
| *Unknown function: X* | See [Indicators](#indicators) and [Calculations](#calculations) for the names |
| *X needs other things in its brackets: X(a, b)* | Your own indicator has other settings. The message shows which ones |
| *In your indicator X: …* | The mistake is not in this script but in the saved indicator. Open it with the pencil in the menu of indicators |
| *This is not a condition* | `RSI(14)` is only a number. `RSI(14) < 30` is a condition |
| *X does nothing here* | Not a mistake, only a note: the script ran, but without this setting |

**Nothing matches?** Remove the conditions one by one until something appears.

**Too many lines on the chart?** Add `SORT(..., limit=8)` before `CHART`. After eight lines the colors run out.

### Scripts from before version 2
In the first version everything was calculated from left to right. `KRKG + PETG / 2` divided the whole sum, and `AND` and `OR` were equal. The app added brackets to the scripts that were saved in it, so they still give the same results. If you keep scripts somewhere else and mix `+` with `/`, or `OR` with `AND`, add the brackets yourself.

## What it can't do

- **Count dividends in the gain of a strategy test.** They can be a rule for buying, but the money from them is not in the result.
- **Use other company numbers,** such as debt or revenue. Only earnings per share and dividends are saved.
- **Look at your portfolio in the past.** `owned`, `gain` and the others know only today.

## On one page

```text
name = calculation                                # names first, if you need them
name(a, b=20) = calculation                       # your own indicator
FILTER(items=[...], conditions=[...])
SORT(property=..., dir=asc|desc, limit=10)
GROUP(conditions=[...], name="...")
CHART(items=[...], from=2024-01-01, to=today, timeframe=1d, rebase=100)

# or only a strategy test
BACKTEST(items=[...], rank=..., hold=5, every=1m, against=SBITOP)
```

| | |
| --- | --- |
| Items | `stocks` `indexes` `all` `portfolio` `prev` `KRKG` `GOLD` `SILVER` `"Group"` `A / B` |
| Candle | `open` `high` `low` `close` `volume` `turnover` `change` |
| Company | `market_cap` `pe` `eps` `dividend_yield` `quantity` `country` `sector` `symbol` `name` |
| Reports | `revenue` `net_profit` `ebitda` `free_cash_flow` `revenue_growth` `profit_growth` `operating_margin` `net_margin` `roe` `roa` `assets` `equity` `cash` `debt` `net_debt` `net_debt_ebitda` `equity_ratio` `current_ratio` `pb` `ps` `ev_ebitda` `fcf_yield` `payout` |
| Portfolio | `owned` `average_price` `gain` `share` `days_held` |
| Compare | `>` `<` `>=` `<=` `=` `!=` `AND` `OR` `NOT` `( )` |
| Calculate | `+` `-` `*` `/` `( )` `ABS` `MIN` `MAX` |
| Look back | `close[1]` `AVG` `SUM` `HIGHEST` `LOWEST` `CHANGE` `COUNT` `SINCE` `CROSSES_ABOVE` `CROSSES_BELOW` |
| Trend | `MA` `EMA` `WMA` `MACD` `MACDSIGNAL` `MACDHIST` |
| Fast or slow | `RSI` `RSIMA` `STOCHK` `STOCHD` |
| Volatility | `BBUP` `BBMID` `BBLOW` `BBWP` `BBWPMA` `ATR` |
| Candle length | `1d` `1w` `1m` `3m` `1y` |
