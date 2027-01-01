import type { Text } from "./language";

// What every word of the script language means, for the suggestions and the short help of the editor.
// The words themselves are in parser/evaluator_core/src/words.rs.

export interface Word {
  /** Also an example of its use */
  word: string;
  about: Text;
}

export const FUNCTIONS: Word[] = [
  { word: "MA(50)", about: "Average of the last candles" },
  { word: "EMA(20)", about: "Average that reacts faster to new prices" },
  { word: "WMA(20)", about: "Average with more weight on recent prices" },
  { word: "BBUP(20, 2)", about: "Upper Bollinger band: length, deviations" },
  { word: "BBMID(20, 2)", about: "Middle Bollinger band: length, deviations" },
  { word: "BBLOW(20, 2)", about: "Lower Bollinger band: length, deviations" },
  { word: "RSI(14)", about: "Strength from 0 to 100. Below 30 it fell a lot, above 70 it rose a lot" },
  { word: "RSIMA(14, 14)", about: "Average of the RSI: RSI length, average length" },
  { word: "BBWP(13, 252)", about: "How volatile it is now, from 0 (calm) to 100: length, candles to compare with" },
  { word: "BBWPMA(13, 252, 5)", about: "Average of BBWP: length, candles to compare with, average length" },
  { word: "MACD(12, 26)", about: "Short average minus the long one: fast, slow" },
  { word: "MACDSIGNAL(12, 26, 9)", about: "Average of the MACD: fast, slow, signal" },
  { word: "MACDHIST(12, 26, 9)", about: "MACD minus its signal: fast, slow, signal" },
  { word: "STOCHK(14, 3)", about: "Close within the recent range, 0 to 100: length, smoothing" },
  { word: "STOCHD(14, 3, 3)", about: "Average of STOCHK: length, smoothing, average length" },
  { word: "ATR(14)", about: "Typical size of a candle, in the currency of the price" },
  { word: "AVG(volume, 20)", about: "Average of anything over the last candles" },
  { word: "SUM(volume, 20)", about: "Sum of the last candles" },
  { word: "HIGHEST(high, 252)", about: "Highest of the last candles" },
  { word: "LOWEST(low, 252)", about: "Lowest of the last candles" },
  { word: "CHANGE(close, 20)", about: "Change in % since so many candles ago" },
  { word: "COUNT(close > open, 10)", about: "How many of the last candles meet a condition" },
  { word: "SINCE(CROSSES_ABOVE(MA(50), MA(200)))", about: "How many candles ago a condition was last true" },
  { word: "CROSSES_ABOVE(MA(50), MA(200))", about: "True on the candle where the first rises above the second" },
  { word: "CROSSES_BELOW(MA(50), MA(200))", about: "True on the candle where the first falls below the second" },
  { word: "ABS(change)", about: "The number without its minus" },
  { word: "MIN(open, close)", about: "The smallest of them" },
  { word: "MAX(open, close)", about: "The largest of them" },
];

export const FIELDS: Word[] = [
  { word: "close", about: "Closing price of a candle" },
  { word: "open", about: "Opening price of a candle" },
  { word: "high", about: "Highest price of a candle" },
  { word: "low", about: "Lowest price of a candle" },
  { word: "price", about: "The same as close" },
  { word: "volume", about: "Number of shares traded" },
  { word: "turnover", about: "Money traded, in euros" },
  { word: "change", about: "Change of a candle in %" },
  { word: "market_cap", about: "Value of the whole company, in euros" },
  { word: "pe", about: "Price divided by the earnings per share of the last published year" },
  { word: "eps", about: "Earnings per share of the last published year, in euros" },
  { word: "dividend_yield", about: "Dividends of a year as a part of the price, in %" },
  { word: "quantity", about: "Number of shares of the company" },
  { word: "sector", about: "Line of business, as text in quotes" },
  { word: "symbol", about: "Symbol, as text in quotes" },
  { word: "name", about: "Name of the company, as text in quotes" },
  { word: "country", about: "Country of the exchange: si or hr" },
  { word: "isin", about: "ISIN, as text in quotes" },
  { word: "mic", about: "Code of the exchange, as text in quotes" },
  { word: "sector_id", about: "Code of the line of business, as text in quotes" },
  { word: "owned", about: "How many shares you own" },
  { word: "average_price", about: "Average price that you paid" },
  { word: "gain", about: "Your gain in %" },
  { word: "share", about: "Share of your portfolio in %" },
  { word: "days_held", about: "Days since you first bought" },
];

export const ITEMS: Word[] = [
  { word: "stocks", about: "All companies" },
  { word: "indexes", about: "All indexes" },
  { word: "all", about: "All companies and indexes" },
  { word: "portfolio", about: "What you own" },
  { word: "prev", about: "What the commands before have left" },
];

export const JOINTS: Word[] = [
  { word: "AND", about: "Both have to be true" },
  { word: "OR", about: "One of them has to be true" },
  { word: "NOT", about: "The opposite of a condition" },
];

export const DURATIONS: Word[] = [
  { word: "1d", about: "One day" }, { word: "1w", about: "One week" }, { word: "1m", about: "One month" }, { word: "3m", about: "Three months" }, { word: "1y", about: "One year" },
];
export const TODAY: Word = { word: "today", about: "The newest prices" };
export const DIRECTIONS: Word[] = [{ word: "desc", about: "Highest first" }, { word: "asc", about: "Lowest first" }];
export const COUNTRIES: Word[] = [{ word: "si", about: "Slovenia" }, { word: "hr", about: "Croatia" }];

/** Settings of the commands. What is written for them has | where the cursor goes. */
export const SETTINGS: (Word & { put: string })[] = [
  { word: "items", put: "items=[|]", about: "What to work with: stocks, symbols or calculations" },
  { word: "conditions", put: "conditions=[|]", about: "What has to be true. All of them count." },
  { word: "property", put: "property=|", about: "What decides the order" },
  { word: "dir", put: "dir=|", about: "desc is the highest first, asc the lowest first" },
  { word: "limit", put: "limit=10|", about: "Keep only so many" },
  { word: "name", put: "name=\"|\"", about: "Name of the group, in quotes" },
  { word: "rebase", put: "rebase=100|", about: "All lines start at this number, which makes them easy to compare" },
  { word: "rank", put: "rank=|", about: "Own the best ones by this calculation" },
  { word: "buy", put: "buy=[|]", about: "When to buy" },
  { word: "sell", put: "sell=[|]", about: "When to sell" },
  { word: "hold", put: "hold=5|", about: "How many companies to own at once" },
  { word: "every", put: "every=|", about: "How often to choose again" },
  { word: "cash", put: "cash=10000|", about: "Money at the start" },
  { word: "add", put: "add=300|", about: "Money added every time" },
  { word: "against", put: "against=|", about: "Index to compare with" },
  { word: "from", put: "from=|", about: "First day, such as 2024-01-31, or 1y for the last year" },
  { word: "to", put: "to=|", about: "Last day, such as 2024-01-31" },
  { word: "timeframe", put: "timeframe=|", about: "Length of a candle" },
];

const PERIOD = ["from", "to", "timeframe"];
/** `first` is written for the first command of a script, `then` for a later one */
export const COMMANDS: (Word & { first: string; then: string; settings: string[] })[] = [
  { word: "FILTER", about: "Keep only what meets the conditions", first: "FILTER(items=[stocks], conditions=[|])", then: "FILTER(conditions=[|])", settings: ["items", "conditions", ...PERIOD] },
  { word: "SORT", about: "Put the results in order", first: "SORT(items=[stocks], property=|, dir=desc)", then: "SORT(property=|, dir=desc)", settings: ["items", "property", "dir", "limit", ...PERIOD] },
  { word: "GROUP", about: "Give some of the results a name", first: "GROUP(items=[stocks], conditions=[|], name=\"\")", then: "GROUP(conditions=[|], name=\"\")", settings: ["items", "conditions", "name", ...PERIOD] },
  { word: "CHART", about: "Draw a chart. It is the last command.", first: "CHART(items=[|])", then: "CHART(|)", settings: ["items", "rebase", ...PERIOD] },
  { word: "BACKTEST", about: "Test a strategy on the past. It is the only command.", first: "BACKTEST(items=[stocks], rank=|, hold=5, every=1m)", then: "", settings: ["items", "rank", "dir", "conditions", "buy", "sell", "hold", "every", "cash", "add", "against", ...PERIOD] },
];
