import type { Country } from "./script";
import type { Text } from "./language";

export type Kind = "find" | "test" | "chart" | "portfolio";
export type Topic = "trend" | "reversal" | "breakout" | "volatility" | "volume" | "size" | "index" | "metal" | "value" | "longterm";

export const KINDS: [Kind, Text][] = [["find", "Find companies"], ["test", "Strategy tests"], ["chart", "Charts"], ["portfolio", "Portfolio"]];
export const TOPICS: [Topic, Text][] = [
  ["trend", "Trend"], ["reversal", "Dips and turns"], ["breakout", "Breakouts"], ["volatility", "Volatility"], ["volume", "Volume"],
  ["size", "Size"], ["index", "Against the index"], ["metal", "Gold and silver"], ["value", "Dividends and results"], ["longterm", "Long term"],
];

/**
 * A ready script. In the code, {index} is the main index, {company} the one on the chart, {three} the sum of three companies,
 * {start} the first day of this year, and {y5} the day five years ago.
 */
interface Entry { kind: Kind; title: Text; about: Text; topics: Topic[]; code: string; countries?: Country[] }
export type LibraryScript = Omit<Entry, "countries">;

const SCRIPTS: Entry[] = [
  {
    kind: "find", title: "High dividends", topics: ["value"],
    about: "Companies that paid more than 4% of their price in a year, the highest first. A very high yield can also mean a special dividend that won’t repeat.",
    code: `FILTER(items=[stocks], conditions=[dividend_yield > 4])
  & SORT(property=dividend_yield, dir=desc)`,
  },
  {
    kind: "find", title: "Cheap for what they earn", topics: ["value"],
    about: "The price is less than ten times the earnings of a year. The cheapest first.",
    code: `FILTER(items=[stocks], conditions=[pe < 10])
  & SORT(property=pe, dir=asc)`,
  },
  {
    kind: "find", title: "Cheap, with a dividend and rising", topics: ["value", "trend"],
    about: "A fair price, a dividend of more than 3%, and the price above its 200-day average. So the market has started to notice too.",
    code: `FILTER(items=[stocks], conditions=[pe < 15 AND dividend_yield > 3 AND close > MA(200)])
  & SORT(property=dividend_yield, dir=desc)`,
  },
  {
    kind: "find", title: "Good and not expensive", topics: ["value"],
    about: "Companies that earn more than 12% a year with the money of their owners, and cost less than 15 times their earnings.",
    code: `FILTER(items=[stocks], conditions=[roe > 12 AND pe < 15])
  & SORT(property=roe, dir=desc)`,
  },
  {
    kind: "find", title: "Cheaper than their books", topics: ["value"],
    about: "All shares together cost less than the equity of the company. There is often a reason, such as a low profit, so the ROE stands next to it.",
    code: `FILTER(items=[stocks], conditions=[pb < 1 AND roe > 0])
  & SORT(property=pb, dir=asc)`,
  },
  {
    kind: "find", title: "Growing sales and profit", topics: ["value"],
    about: "Revenue rose by more than 5% and the profit by more than 10% in the last published year.",
    code: `FILTER(items=[stocks], conditions=[revenue_growth > 5 AND profit_growth > 10])
  & SORT(property=profit_growth, dir=desc)`,
  },
  {
    kind: "find", title: "Hardly any debt", topics: ["value"],
    about: "The business could pay its net debt in less than a year, and at least half of everything was paid with the money of the owners.",
    code: `FILTER(items=[stocks], conditions=[net_debt_ebitda < 1 AND equity_ratio > 50])
  & SORT(property=net_debt_ebitda, dir=asc)`,
  },
  {
    kind: "find", title: "A dividend they can afford", topics: ["value"],
    about: "More than 3% of the price in a year, and less than 70% of the profit is paid out.",
    code: `FILTER(items=[stocks], conditions=[dividend_yield > 3 AND payout < 70])
  & SORT(property=dividend_yield, dir=desc)`,
  },
  {
    kind: "test", title: "Good companies at a fair price", topics: ["value", "longterm"],
    about: "Once a year the five with the highest ROE among those with a P/E below 15. Every report counts from the day it was published. The app has reports from 2022 on.",
    code: `BACKTEST(items=[stocks], conditions=[pe < 15], rank=roe, hold=5, every=1y,
  from=2022-06-01, against={index})`,
  },
  {
    kind: "test", title: "The cheapest five", topics: ["value", "longterm"],
    about: "Once a year the five companies with the lowest P/E. Dividends are not part of the result, so the real one was better.",
    code: `BACKTEST(items=[stocks], rank=pe, dir=asc, hold=5, every=1y,
  from={y5}, against={index})`,
  },
  {
    kind: "test", title: "The highest dividends", topics: ["value", "longterm"],
    about: "Once a year the five companies with the highest dividend yield. The dividends themselves are not part of the result.",
    code: `BACKTEST(items=[stocks], rank=dividend_yield, hold=5, every=1y,
  from={y5}, against={index})`,
  },
  {
    kind: "chart", title: "The price with its P/E", topics: ["value", "longterm"],
    about: "Shows if a company is cheap or expensive compared with its own past.",
    code: "CHART(items=[{company}, pe, dividend_yield], from={y5}, timeframe=1w)",
  },
  {
    kind: "chart", title: "The price with sales and profit", topics: ["value", "longterm"],
    about: "Shows if the price rises because the company grows. The lines move on the day of a new report.",
    code: "CHART(items=[{company}, revenue, net_profit], from=2022-01-01, timeframe=1w)",
  },
  {
    kind: "find", title: "All stocks", topics: ["size"],
    about: "The whole market, the largest company first.",
    code: "SORT(items=[stocks], property=market_cap, dir=desc)",
  },
  {
    kind: "find", title: "Uptrend", topics: ["trend"],
    about: "The short average is above the long one. Those with the lowest RSI, so the most rested, come first.",
    code: `FILTER(items=[stocks], conditions=[MA(36) > MA(58)])
  & SORT(property=RSI(14), dir=asc)`,
  },
  {
    kind: "find", title: "Strong uptrend", topics: ["trend"],
    about: "The price is above the 50-day average, and that is above the 200-day one. The largest gain in half a year comes first.",
    code: `FILTER(items=[stocks], conditions=[close > MA(50) AND MA(50) > MA(200)])
  & SORT(property=CHANGE(close, 120), dir=desc)`,
  },
  {
    kind: "find", title: "A dip in an uptrend", topics: ["trend", "reversal"],
    about: "The long trend is up, but the last weeks were weak.",
    code: `FILTER(items=[stocks], conditions=[MA(50) > MA(200) AND RSI(14) < 45])
  & SORT(property=RSI(14), dir=asc)`,
  },
  {
    kind: "find", title: "Fresh golden cross", topics: ["trend"],
    about: "The 50-day average rose above the 200-day one in the last month. Many see it as the start of a long uptrend.",
    code: `days = SINCE(CROSSES_ABOVE(MA(50), MA(200)))

FILTER(items=[stocks], conditions=[days <= 20])
  & SORT(property=days, dir=asc)`,
  },
  {
    kind: "find", title: "Fresh death cross", topics: ["trend"],
    about: "The opposite: the 50-day average fell below the 200-day one in the last month.",
    code: `days = SINCE(CROSSES_BELOW(MA(50), MA(200)))

FILTER(items=[stocks], conditions=[days <= 20])
  & SORT(property=days, dir=asc)`,
  },
  {
    kind: "find", title: "MACD turns up", topics: ["trend", "reversal"],
    about: "The MACD rose above its signal in the last five days. It is faster than a cross of averages, but wrong more often.",
    code: `days = SINCE(CROSSES_ABOVE(MACD(12, 26), MACDSIGNAL(12, 26, 9)))

FILTER(items=[stocks], conditions=[days <= 5])
  & SORT(property=days, dir=asc)`,
  },
  {
    kind: "find", title: "Strong on weekly candles", topics: ["trend"],
    about: "RSI above 60, counted in weeks. It ignores the noise of single days.",
    code: `FILTER(items=[stocks], conditions=[RSI(14) > 60], timeframe=1w)
  & SORT(property=RSI(14), dir=desc)`,
  },
  {
    kind: "find", title: "Rising day after day", topics: ["trend"],
    about: "At least four of the last five closes were higher than the day before.",
    code: `up = COUNT(close > close[1], 5)

FILTER(items=[stocks], conditions=[up >= 4])
  & SORT(property=CHANGE(close, 5), dir=desc)`,
  },
  {
    kind: "find", title: "Bull and bear", topics: ["trend"],
    about: "The market in two tables: companies in an uptrend and in a downtrend.",
    code: `FILTER(items=[stocks], conditions=[price > 0])
  & GROUP(conditions=[MA(36) > MA(58)], name="Bull trend")
  & GROUP(conditions=[MA(36) <= MA(58)], name="Bear trend")`,
  },
  {
    kind: "find", title: "Oversold", topics: ["reversal"],
    about: "RSI below 30: sold heavily in the last weeks. It can turn, or keep falling.",
    code: `FILTER(items=[stocks], conditions=[RSI(14) < 30])
  & SORT(property=RSI(14), dir=asc)`,
  },
  {
    kind: "find", title: "Turning up after a fall", topics: ["reversal"],
    about: "The RSI came back above 30 in the last ten days, so the heavy selling may be over.",
    code: `days = SINCE(CROSSES_ABOVE(RSI(14), 30))

FILTER(items=[stocks], conditions=[days <= 10])
  & SORT(property=days, dir=asc)`,
  },
  {
    kind: "find", title: "Below the lower band", topics: ["reversal", "volatility"],
    about: "The price is below the lower Bollinger Band, which is unusually low for the last 20 days.",
    code: `FILTER(items=[stocks], conditions=[close < BBLOW(20, 2)])
  & SORT(property=close / BBLOW(20, 2), dir=asc)`,
  },
  {
    kind: "find", title: "Furthest below the year’s high", topics: ["reversal"],
    about: "Ten companies that fell the most from their highest price of the last year. 0.8 means 20% below it.",
    code: "SORT(items=[stocks], property=close / HIGHEST(high, 252), dir=asc, limit=10)",
  },
  {
    kind: "find", title: "Close to the year’s high", topics: ["breakout", "trend"],
    about: "Less than 5% below the highest price of the last year. Strong companies spend a lot of time there.",
    code: `top = close / HIGHEST(high, 252)

FILTER(items=[stocks], conditions=[top > 0.95])
  & SORT(property=top, dir=desc)`,
  },
  {
    kind: "find", title: "New high this month", topics: ["breakout"],
    about: "The price rose above everything from the year before, some time in the last 20 days.",
    code: `days = SINCE(close > HIGHEST(high, 252)[1])

FILTER(items=[stocks], conditions=[days <= 20])
  & SORT(property=days, dir=asc)`,
  },
  {
    kind: "find", title: "Breakout with volume", topics: ["breakout", "volume"],
    about: "In the last ten days, the price passed its high of three months while many more shares than usual were traded.",
    code: `breakout = close > HIGHEST(high, 60)[1] AND volume > 1.5 * AVG(volume, 20)[1]

FILTER(items=[stocks], conditions=[SINCE(breakout) <= 10])
  & SORT(property=SINCE(breakout), dir=asc)`,
  },
  {
    kind: "find", title: "Quiet stocks", topics: ["volatility"],
    about: "Lowest volatility first, compared with the company’s own last year. Big moves often start from such calm, in either direction.",
    code: "SORT(items=[stocks], property=BBWP(13, 252), dir=asc)",
  },
  {
    kind: "find", title: "Quiet in an uptrend", topics: ["volatility", "trend"],
    about: "Calm, but above the 200-day average. If it moves, the trend is on your side.",
    code: `FILTER(items=[stocks], conditions=[BBWP(13, 252) < 25 AND close > MA(200)])
  & SORT(property=BBWP(13, 252), dir=asc)`,
  },
  {
    kind: "find", title: "Smallest daily moves", topics: ["volatility"],
    about: "The average daily range in percent of the price. The calmest companies come first.",
    code: `range = ATR(14) / close * 100

SORT(items=[stocks], property=range, dir=asc, limit=15)`,
  },
  {
    kind: "find", title: "Unusual volume", topics: ["volume"],
    about: "At least twice as many shares as usual were traded on the last day. Something may have happened.",
    code: `times = volume / AVG(volume, 20)[1]

FILTER(items=[stocks], conditions=[times > 2])
  & SORT(property=times, dir=desc)`,
  },
  {
    kind: "find", title: "Easiest to trade", topics: ["volume", "size"],
    about: "The highest average turnover in euros over the last 20 days. Here an order moves the price the least.",
    code: "SORT(items=[stocks], property=AVG(turnover, 20), dir=desc, limit=10)",
  },
  {
    kind: "find", title: "Strong and easy to trade", topics: ["volume", "trend"],
    about: "An uptrend, but only where more than 50,000 € a day change hands. Change the amount to fit your orders.",
    code: `liquid = AVG(turnover, 60) > 50000
strong = close > MA(200) AND CHANGE(close, 120) > 10

FILTER(items=[stocks], conditions=[liquid, strong])
  & SORT(property=CHANGE(close, 120), dir=desc)`,
  },
  {
    kind: "find", title: "Today’s biggest movers", topics: ["volatility"],
    about: "More than 1% in either direction.",
    code: `FILTER(items=[stocks], conditions=[change > 1 OR change < -1])
  & SORT(property=change, dir=desc)`,
  },
  {
    kind: "find", title: "Better than the index", topics: ["index", "trend"],
    about: "Companies that gained more than the main index in the last half a year.",
    code: `FILTER(items=[stocks], conditions=[CHANGE(close, 120) > CHANGE({index}, 120)])
  & SORT(property=CHANGE(close, 120), dir=desc)`,
  },
  {
    kind: "find", title: "The weakest of the largest", topics: ["size", "reversal"],
    about: "First the 15 largest companies, then only the weak ones among them.",
    code: `SORT(items=[stocks], property=market_cap, dir=desc, limit=15)
  & FILTER(conditions=[RSI(14) < 45])`,
  },
  {
    kind: "find", title: "What it found a year ago", topics: ["trend"],
    about: "Strong companies as they were on that day. Compare with their charts to see what came next.",
    code: `FILTER(items=[stocks], conditions=[close > MA(200) AND RSI(14) > 60], to={y1})
  & SORT(property=RSI(14), dir=desc)`,
  },
  {
    kind: "portfolio", title: "My companies", topics: ["reversal"],
    about: "Everything you own, the lowest RSI first.",
    code: "SORT(items=[portfolio], property=RSI(14), dir=asc)",
  },
  {
    kind: "portfolio", title: "My best and worst", topics: ["size"],
    about: "Sorted by your gain in percent, from your average price.",
    code: "SORT(items=[portfolio], property=gain, dir=desc)",
  },
  {
    kind: "portfolio", title: "My largest positions", topics: ["size"],
    about: "Sorted by their share of your portfolio. A few large ones mean more risk.",
    code: "SORT(items=[portfolio], property=share, dir=desc)",
  },
  {
    kind: "portfolio", title: "Falling trend", topics: ["trend"],
    about: "What you own with MA 36 below MA 58.",
    code: `FILTER(items=[portfolio], conditions=[MA(36) < MA(58)])
  & SORT(property=change, dir=asc)`,
  },
  {
    kind: "portfolio", title: "Time to look closer", topics: ["trend"],
    about: "You are more than 10% down, and the price is below the 200-day average too.",
    code: `FILTER(items=[portfolio], conditions=[gain < -10 AND close < MA(200)])
  & SORT(property=gain, dir=asc)`,
  },
  {
    kind: "portfolio", title: "Winners that are running hot", topics: ["reversal"],
    about: "In profit, with an RSI above 70. They rose quickly and may need a rest.",
    code: `FILTER(items=[portfolio], conditions=[gain > 0 AND RSI(14) > 70])
  & SORT(property=RSI(14), dir=desc)`,
  },
  {
    kind: "portfolio", title: "My companies with a falling profit", topics: ["value"],
    about: "The profit of the newest report is lower than the year before. The biggest fall first.",
    code: `FILTER(items=[portfolio], conditions=[profit_growth < 0])
  & SORT(property=profit_growth, dir=asc)`,
  },
  {
    kind: "portfolio", title: "My companies with much debt", topics: ["value"],
    about: "The business would need more than three years to pay its net debt.",
    code: `FILTER(items=[portfolio], conditions=[net_debt_ebitda > 3])
  & SORT(property=net_debt_ebitda, dir=desc)`,
  },
  {
    kind: "portfolio", title: "What my companies pay", topics: ["value"],
    about: "The dividend yield and the P/E of everything you own, the highest yield first.",
    code: `SORT(items=[portfolio], property=pe)
  & SORT(property=dividend_yield, dir=desc)`,
  },
  {
    kind: "portfolio", title: "My companies by trend", topics: ["trend"],
    about: "In two groups: above and below their 200-day average.",
    code: `SORT(items=[portfolio], property=close / MA(200), dir=desc)
  & GROUP(conditions=[close > MA(200)], name="Above the average")
  & GROUP(conditions=[close <= MA(200)], name="Below the average")`,
  },
  {
    kind: "portfolio", title: "Held for over a year", topics: ["longterm"],
    about: "What you have owned the longest, with the oldest first.",
    code: `FILTER(items=[portfolio], conditions=[days_held > 365])
  & SORT(property=days_held, dir=desc)`,
  },
  {
    kind: "portfolio", title: "My companies this year", topics: ["trend"],
    about: "All on one chart, start = 100.",
    code: `SORT(items=[portfolio], property=share, dir=desc, limit=8)
  & CHART(from={start}, rebase=100)`,
  },
  {
    kind: "portfolio", title: "My companies and the index", topics: ["index"],
    about: "Your five largest positions together with the main index, start = 100.",
    code: `SORT(items=[portfolio], property=share, dir=desc, limit=5)
  & CHART(items=[prev, {index}], from={y1}, rebase=100)`,
  },
  {
    kind: "test", title: "The strongest five", topics: ["trend"],
    about: "Every month it owns the five companies that are the furthest above their 200-day average.",
    code: `BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m,
  from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Half-year winners", topics: ["trend"],
    about: "Every quarter the five companies with the largest gain in half a year, but only those in an uptrend. Fewer trades, so fewer fees.",
    code: `BACKTEST(items=[stocks], rank=CHANGE(close, 120), hold=5, every=3m,
  conditions=[close > MA(200)], from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Only companies that are easy to trade", topics: ["trend", "volume"],
    about: "The strongest five, chosen only among those with enough turnover. Closer to what you could really buy.",
    code: `BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m,
  conditions=[AVG(turnover, 60) > 50000], from={y8}, against={index})`,
  },
  {
    kind: "test", title: "The calmest companies", topics: ["volatility"],
    about: "Every quarter the eight companies with the smallest daily moves. It tests if calm pays.",
    code: `BACKTEST(items=[stocks], rank=ATR(60) / close, dir=asc, hold=8, every=3m,
  conditions=[AVG(turnover, 60) > 10000], from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Last year’s losers", topics: ["reversal", "longterm"],
    about: "Once a year the five companies that fell the most. The opposite of following the trend.",
    code: `BACKTEST(items=[stocks], rank=CHANGE(close, 250), dir=asc, hold=5, every=1y,
  from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Trend with a safety net", topics: ["trend"],
    about: "Buys a rising trend, sells when it ends or after a loss of 15%.",
    code: `BACKTEST(items=[stocks],
  buy=[CROSSES_ABOVE(MA(50), MA(200))],
  sell=[CROSSES_BELOW(MA(50), MA(200)) OR gain < -15],
  hold=5, from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Breakout", topics: ["breakout"],
    about: "Buys a new high of half a year, and sells when the price falls below its low of three months.",
    code: `BACKTEST(items=[stocks],
  buy=[close > HIGHEST(high, 120)[1]],
  sell=[close < LOWEST(low, 60)[1]],
  hold=5, from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Buy the dip", topics: ["reversal", "trend"],
    about: "Buys when a company in an uptrend falls back, sells when it has recovered or after 60 days.",
    code: `BACKTEST(items=[stocks],
  buy=[close > MA(200) AND RSI(14) < 35],
  sell=[RSI(14) > 60 OR days_held > 60],
  hold=5, from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Out of the calm", topics: ["volatility", "breakout"],
    about: "Buys when a quiet company rises above its high of one month. Sells at the 50-day average.",
    code: `quiet = BBWP(13, 252) < 25

BACKTEST(items=[stocks],
  buy=[quiet[1] AND close > HIGHEST(high, 20)[1]],
  sell=[close < MA(50)],
  hold=5, from={y8}, against={index})`,
  },
  {
    kind: "test", title: "300 € every month", topics: ["longterm", "reversal"],
    about: "Into the company with the lowest RSI, without selling.",
    code: `BACKTEST(items=[stocks], rank=RSI(14), dir=asc,
  add=300, every=1m, from={y5}, against={index})`,
  },
  {
    kind: "test", title: "Saving into large companies", topics: ["longterm", "size"],
    about: "300 € every month among companies worth over half a billion, always into the one it owns the least of.",
    code: `BACKTEST(items=[stocks], conditions=[market_cap > 500000000],
  add=300, every=1m, from={y8}, against={index})`,
  },
  {
    kind: "test", title: "Gold or silver", topics: ["metal", "trend"],
    about: "The stronger of the two, every quarter.",
    code: "BACKTEST(items=[GOLD, SILVER], rank=CHANGE(close, 120), hold=1, every=3m, from={y8})",
  },
  {
    kind: "test", title: "Gold only in an uptrend", topics: ["metal", "trend"],
    about: "Owns gold above its 200-day average, and cash below it. Compared with simply keeping gold.",
    code: `BACKTEST(items=[GOLD], buy=[close > MA(200)], sell=[close < MA(200)],
  hold=1, from={y8}, against=GOLD)`,
  },
  {
    kind: "chart", title: "Trend of a company", topics: ["trend"],
    about: "Candles with the 50 and 200-day average, and the RSI below.",
    code: "CHART(items=[{company}, MA(50), MA(200), RSI(14)], from={y3})",
  },
  {
    kind: "chart", title: "Is it beating the index?", topics: ["index", "trend"],
    about: "The line rises when the company does better than the index, also when both fall.",
    code: "CHART(items=[{company} / {index}, MA(50)], from={y5}, timeframe=1w)",
  },
  {
    kind: "chart", title: "Distance from the average", topics: ["trend", "reversal"],
    about: "How many percent the price is above or below its 200-day average. Extremes often don’t last.",
    code: "CHART(items=[{company}, MA(200), (close / MA(200) - 1) * 100], from={y5})",
  },
  {
    kind: "chart", title: "Bands and calm", topics: ["volatility"],
    about: "Bollinger Bands, and below them the volatility compared with the last year.",
    code: `CHART(items=[{company}, BBUP(20, 2), BBMID(20, 2), BBLOW(20, 2), BBWP(13, 252)],
  from={y1})`,
  },
  {
    kind: "chart", title: "Price channel", topics: ["breakout"],
    about: "The high and the low of the last three months. Leaving the channel is a breakout.",
    code: "CHART(items=[{company}, HIGHEST(high, 60)[1], LOWEST(low, 60)[1]], from={y1})",
  },
  {
    kind: "chart", title: "Weekly trend with MACD", topics: ["trend", "longterm"],
    about: "Weekly candles with the MACD and its signal, for decisions over months.",
    code: `CHART(items=[{company}, MA(40), MACD(12, 26), MACDSIGNAL(12, 26, 9)],
  from={y5}, timeframe=1w)`,
  },
  {
    kind: "chart", title: "How much is traded", topics: ["volume"],
    about: "The average daily turnover in euros over 20 and 120 days.",
    code: "CHART(items=[{company}, AVG(turnover, 20), AVG(turnover, 120)], from={y3})",
  },
  {
    kind: "chart", title: "Your own index", topics: ["index"],
    about: "The average price of three companies as one line. Put in your own.",
    code: "CHART(items=[({three}) / 3], from={y3})",
  },
  {
    kind: "chart", title: "This year’s winners", topics: ["trend"],
    about: "The five companies that gained the most in half a year, start = 100.",
    code: `SORT(items=[stocks], property=CHANGE(close, 120), dir=desc, limit=5)
  & CHART(from={start}, rebase=100)`,
  },
  {
    kind: "chart", title: "Slovenia this year", topics: ["size", "index"], countries: ["si"],
    about: "The largest companies and SBITOP, start = 100.",
    code: `FILTER(items=[stocks, SBITOP], conditions=[country = si])
  & SORT(property=market_cap, dir=desc, limit=8)
  & CHART(from={start}, rebase=100)`,
  },
  {
    kind: "chart", title: "Croatia this year", topics: ["size"], countries: ["hr"],
    about: "The largest companies, start = 100.",
    code: `FILTER(items=[stocks], conditions=[country = hr])
  & SORT(property=market_cap, dir=desc, limit=8)
  & CHART(from={start}, rebase=100)`,
  },
  {
    kind: "chart", title: "Indexes, 3 years", topics: ["index", "longterm"],
    about: "All indexes, start = 100.",
    code: "CHART(items=[indexes], from={y3}, rebase=100)",
  },
  {
    kind: "chart", title: "Slovenia / Croatia", topics: ["index"], countries: ["si", "hr"],
    about: "The ratio of the main indexes.",
    code: "CHART(items=[SBITOP / CBX], timeframe=1w)",
  },
  {
    kind: "chart", title: "Gold, silver and stocks", topics: ["metal", "index", "longterm"],
    about: "With the main index, start = 100.",
    code: "CHART(items=[GOLD, SILVER, {index}], from={y5}, rebase=100)",
  },
  {
    kind: "chart", title: "Gold with its trend", topics: ["metal", "trend", "longterm"],
    about: "Weekly candles with the average of 40 weeks, in euros.",
    code: "CHART(items=[GOLD, MA(40), RSI(14)], timeframe=1w)",
  },
  {
    kind: "chart", title: "Gold / Silver", topics: ["metal"],
    about: "How much silver one weight of gold buys.",
    code: "CHART(items=[GOLD / SILVER], timeframe=1w)",
  },
  {
    kind: "chart", title: "The index in gold", topics: ["metal", "index", "longterm"],
    about: "It rises only when stocks do better than gold.",
    code: "CHART(items=[{index} / GOLD, MA(40)], timeframe=1w)",
  },
];

const yearsAgo = (n: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
};

/** All scripts that make sense with the countries on the website, filled in for the symbol on the chart */
export function library(only: Country | null, symbol: string, /** Those about the business come first */ business = false): LibraryScript[] {
  const croatian = only === "hr";
  const index = croatian ? "CBX" : "SBITOP";
  const words: Record<string, string> = {
    index,
    // a formula or the index itself would make no sense in "against the index"
    company: /^[A-Z][A-Z0-9]*$/.test(symbol) && symbol !== index ? symbol : croatian ? "KOEI" : "KRKG",
    three: croatian ? "KOEI + PODR + ADPL" : "KRKG + PETG + NLBR",
    start: `${new Date().getFullYear()}-01-01`,
  };
  const fill = (code: string) => code.replace(/\{(?:y(\d)|(\w+))\}/g, (_, years, word) => (years ? yearsAgo(Number(years)) : words[word]));
  const all = business ? [...SCRIPTS].sort((a, b) => Number(b.topics.includes("value")) - Number(a.topics.includes("value"))) : SCRIPTS;
  return all.filter((s) => !only || !s.countries || s.countries.join() === only).map(({ countries: _, ...s }) => ({ ...s, code: fill(s.code) }));
}
