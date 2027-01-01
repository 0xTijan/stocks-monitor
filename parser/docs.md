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

Press `Shift` + `Enter` to run a script. **Examples** in the script panel has more to start from.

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

**Sold heavily.** `RSI(14) > 0` leaves out companies with too few prices, see [why](#too-few-prices-count-as-0).

```dsl
FILTER(items=[stocks], conditions=[RSI(14) < 30 AND RSI(14) > 0])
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

**Today's biggest movers.** More than 1% in either direction.

```dsl
FILTER(items=[stocks], conditions=[change > 1 OR change < -1])
  & SORT(property=change, dir=desc)
```

### Rank companies

**Furthest above the 200-day average.** `MA(1)` is the average of one day, so simply the last close. 1.10 means 10% above the average.

```dsl
SORT(items=[stocks], property=MA(1) / MA(200), dir=desc, limit=10)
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

**What would this screen have found then?** `to` stops the clock: all indicators are calculated as if it were that day. Use `MA(1)` in place of `price`, because `price` is always the latest one.

```dsl
FILTER(items=[stocks], conditions=[MA(1) > MA(200) AND RSI(14) > 60], to=2025-06-30)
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

Every indicator you use in the conditions gets its own column in the results. You can use several filters one after another, which is the same as joining their conditions with `AND`.

### SORT
Puts the items in order, and can keep only the first few.

| Setting | What it is |
| --- | --- |
| `property` | What to sort by. Always needed |
| `dir` | `asc` starts with the lowest, which is the default. `desc` starts with the highest |
| `limit` | How many to keep |

You can sort by:
- data: `market_cap`, `price`, `change`, `quantity` (number of shares), `name`, `symbol`, `country`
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
| `from` | First day, such as `2024-01-01` | 2015-01-01 |
| `to` | Last day, or `today` | Today |
| `timeframe` | Length of one candle | `1d` |
| `rebase` | Every line starts at this number | Real prices |

- **One item** is drawn with candles. **Several** become lines, with the change in percent since the first visible day.
- **Indicators belong to the items before them.** In `[KRKG, RSI(14), PETG]` only Krka gets an RSI.
- **An indicator of something else** takes its symbol at the end: `RSI(14, SBITOP)`. That item is drawn too.

```dsl
CHART(items=[KRKG, MA(50), MA(200), RSI(14)], from=2023-01-01, timeframe=1w)
```

> [!WARNING]
> `from`, `to` and `timeframe` count for the **whole script**, also for the filter before the chart. Read [Time](#time) before you chart a short period.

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

A condition compares two things. Each can be a number, an indicator or one of these:

| Word | Meaning |
| --- | --- |
| `price` | Latest price in euros, or the value of an index |
| `change` | Change since the previous close, in %. `-2` is a fall of 2% |
| `market_cap` | Value of the whole company in euros |
| `country` | `country = si` for Slovenia, `country = hr` for Croatia |

Compare with `>`, `<`, `>=`, `<=`, `=` and `!=` (not equal).

Join conditions with `AND` (both must be true) and `OR` (one is enough), in capitals.

> [!WARNING]
> `AND` and `OR` are read from left to right, and neither goes first. Use brackets whenever you mix them:
> `(RSI(14) < 30 OR RSI(14) > 70) AND country = si`

```dsl
FILTER(items=[stocks], conditions=[(RSI(14) < 30 OR RSI(14) > 70) AND country = si])
```

## Calculations

You can add with `+` and divide with `/`, in `items` and in `SORT`. A plain number works too.

| You write | What it tells |
| --- | --- |
| `KRKG / SBITOP` | How a company does against the market |
| `GOLD / SILVER` | How many times more gold costs than silver |
| `(KRKG + PETG) / 2` | The average of two prices |
| `MA(36) / MA(58)` | Strength of a trend, in `SORT`. Above 1 it is up |

These too are read from left to right, so `KRKG + PETG / 2` divides the whole sum. Brackets make it clear.

To use indicators in a calculation on a chart, say whose they are: `MA(36, KRKG) / MA(58, KRKG)`.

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
SORT(items=[stocks], property=ATR(14) / MA(1), dir=desc, limit=10)
```

### Without numbers
You can leave the numbers out: `RSI()` is `RSI(14)`, `BBWP()` is `BBWP(13, 252)`, and the others use the numbers in the tables above. The averages are the exception: `MA()`, `EMA()` and `WMA()` use 14. Writing the numbers is clearer.

## Time

### Length of a candle
`timeframe` is a number with a letter: `d` day, `w` week, `m` month, `y` year. So `1d`, `1w`, `2w`, `1m`, `3m` and `1y` all work. There is one price a day, so nothing shorter exists.

It changes what the indicators mean. `MA(50)` is 50 days with `1d`, and almost a year with `1w`.

### A date in the past
With `to` you see what a script would have found on that day. `to`, `from` and `timeframe` go in `CHART`, or in the first command when you don't draw anything.

Four things don't go back: `price`, `change`, `market_cap` and the price columns in the results are always the latest ones.

### Too few prices count as 0
An indicator can only use the prices between `from` and `to`. When there are too few of them, its value in a condition is 0. That has two effects:

- **A short chart can empty a screen.** This asks for a 200-day average of a few weeks, so nothing is ever above 0:

```text
FILTER(items=[stocks], conditions=[MA(200) > 0]) & CHART(from=<three weeks ago>)
```

  Start earlier and zoom in on the chart instead. For `MA(200)` you need about ten months before the first day you care about.

- **"Less than" finds companies without an answer.** A company that has just been listed has an RSI of 0, so it meets `RSI(14) < 30`. Add `AND RSI(14) > 0`.

## When something goes wrong

| Message | What to do |
| --- | --- |
| *Can't read the script at: …* | The mistake is at the start of the quoted text, or just before it. Look for a missing comma, a small letter in `AND`, or something the language doesn't have |
| *The script ends too early, is a bracket missing?* | Close every `(` and `[` |
| *The first command needs items=[...]* | Say where to start, for example `items=[stocks]` |
| *CHART must be the last command* | Move `CHART` to the end |
| *Could not load prices for X* | There is no such symbol. Find the right one with the search |
| *Unknown identifier in filter condition: X* | Only `price`, `change`, `market_cap` and `country` can be used, besides indicators |
| *Unknown function: X* | See [Indicators](#indicators) for the names. A simple average is `MA`, not `SMA` |
| *No series found for function call …* | An indicator of another item, such as `MA(36, SBITOP)`, only works in `CHART` |
| *No data found for item A/B* | A calculation has no price or market cap. Use indicators in its conditions |

**Nothing matches?** Remove the conditions one by one until something appears. With [a short `from`](#too-few-prices-count-as-0) the indicators may have too few prices.

**Too many lines on the chart?** Add `SORT(..., limit=8)` before `CHART`. After eight lines the colors run out.

## What it can't do

- **Test a strategy.** `BACKTEST` is planned. Until then, [look back with `to`](#a-date-in-the-past).
- **Notice a crossing.** You can ask whether `MA(50)` is above `MA(200)` today, but not whether that happened this week.
- **Subtract, multiply, or calculate in a condition.** `MA(36) / MA(58) > 1` doesn't work, but `MA(36) > MA(58)` says the same.
- **Use volume, dividends or sectors.** Only prices, market cap and country.

## On one page

```text
FILTER(items=[...], conditions=[...])
SORT(property=..., dir=asc|desc, limit=10)
GROUP(conditions=[...], name="...")
CHART(items=[...], from=2024-01-01, to=today, timeframe=1d, rebase=100)
```

| | |
| --- | --- |
| Items | `stocks` `indexes` `all` `portfolio` `prev` `KRKG` `GOLD` `SILVER` `"Group"` `A / B` |
| Data | `price` `change` `market_cap` `country` |
| Compare | `>` `<` `>=` `<=` `=` `!=` `AND` `OR` `( )` |
| Calculate | `+` `/` |
| Trend | `MA` `EMA` `WMA` `MACD` `MACDSIGNAL` `MACDHIST` |
| Fast or slow | `RSI` `RSIMA` `STOCHK` `STOCHD` |
| Volatility | `BBUP` `BBMID` `BBLOW` `BBWP` `BBWPMA` `ATR` |
| Candles | `1d` `1w` `1m` `3m` `1y` |
