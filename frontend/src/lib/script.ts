import { Text } from "@/lib/language";

// Translates between the chart toolbar (symbol, timeframe, indicators, comparisons)
// and the scripting language, in both directions.

export interface IndicatorType {
  key: string;
  name: Text;
  short: string;
  about: Text;
  params: { label: Text; value: number; decimal?: boolean }[];
  /** Functions of the scripting language that this indicator draws */
  calls: (p: number[]) => { fn: string; args: number[]; style?: "line" | "thin" | "histogram"; second?: boolean }[];
  /** Horizontal guide lines of its panel */
  guides?: number[];
}

export const INDICATORS: IndicatorType[] = [
  {
    key: "MA", name: "Moving Average", short: "MA", about: "Average closing price",
    params: [{ label: "Length", value: 36 }],
    calls: ([n]) => [{ fn: "MA", args: [n] }],
  },
  {
    key: "EMA", name: "Exponential Moving Average", short: "EMA", about: "Average that reacts faster to new prices",
    params: [{ label: "Length", value: 20 }],
    calls: ([n]) => [{ fn: "EMA", args: [n] }],
  },
  {
    key: "WMA", name: "Weighted Moving Average", short: "WMA", about: "Average with more weight on recent prices",
    params: [{ label: "Length", value: 20 }],
    calls: ([n]) => [{ fn: "WMA", args: [n] }],
  },
  {
    key: "BB", name: "Bollinger Bands", short: "BB", about: "Moving average with volatility bands",
    params: [{ label: "Length", value: 20 }, { label: "Deviations", value: 2, decimal: true }],
    calls: ([n, d]) => [
      { fn: "BBUP", args: [n, d], style: "thin" },
      { fn: "BBMID", args: [n, d], style: "thin" },
      { fn: "BBLOW", args: [n, d], style: "thin" },
    ],
  },
  {
    key: "RSI", name: "Relative Strength Index", short: "RSI", about: "Overbought or oversold, 0 to 100",
    params: [{ label: "Length", value: 14 }],
    calls: ([n]) => [{ fn: "RSI", args: [n] }],
    guides: [80, 50, 20],
  },
  {
    key: "RSIMA", name: "RSI Moving Average", short: "RSI MA", about: "Smoothed RSI, drawn in the RSI panel",
    params: [{ label: "RSI length", value: 14 }, { label: "MA length", value: 14 }],
    calls: ([n, m]) => [{ fn: "RSIMA", args: [n, m] }],
    guides: [80, 50, 20],
  },
  {
    key: "MACD", name: "MACD", short: "MACD", about: "Trend strength from two averages",
    params: [{ label: "Fast", value: 12 }, { label: "Slow", value: 26 }, { label: "Signal", value: 9 }],
    calls: ([f, s, g]) => [
      { fn: "MACDHIST", args: [f, s, g], style: "histogram" },
      { fn: "MACD", args: [f, s] },
      { fn: "MACDSIGNAL", args: [f, s, g], second: true },
    ],
  },
  {
    key: "STOCH", name: "Stochastic", short: "Stoch", about: "Close within the recent range, 0 to 100",
    params: [{ label: "%K length", value: 14 }, { label: "%K smoothing", value: 3 }, { label: "%D length", value: 3 }],
    calls: ([n, k, d]) => [
      { fn: "STOCHK", args: [n, k] },
      { fn: "STOCHD", args: [n, k, d], second: true },
    ],
    guides: [80, 50, 20],
  },
  {
    key: "BBWP", name: "Bollinger Band Width Percentile", short: "BBWP", about: "How volatile it is compared to its past",
    params: [{ label: "Length", value: 13 }, { label: "Lookback", value: 252 }],
    calls: ([n, l]) => [{ fn: "BBWP", args: [n, l] }],
    guides: [80, 50, 20],
  },
  {
    key: "BBWPMA", name: "BBWP Moving Average", short: "BBWP MA", about: "Smoothed BBWP, drawn in the BBWP panel",
    params: [{ label: "Length", value: 13 }, { label: "Lookback", value: 252 }, { label: "MA length", value: 5 }],
    calls: ([n, l, m]) => [{ fn: "BBWPMA", args: [n, l, m] }],
    guides: [80, 50, 20],
  },
  {
    key: "ATR", name: "Average True Range", short: "ATR", about: "Typical size of a candle",
    params: [{ label: "Length", value: 14 }],
    calls: ([n]) => [{ fn: "ATR", args: [n] }],
  },
];

export const indicatorType = (key: string) => INDICATORS.find((i) => i.key === key)!;

export const TIMEFRAMES = [
  { value: "1d", label: "D", name: "Daily" },
  { value: "1w", label: "W", name: "Weekly" },
  { value: "1m", label: "M", name: "Monthly" },
  { value: "3m", label: "3M", name: "Quarterly" },
  { value: "1y", label: "Y", name: "Yearly" },
] satisfies { value: string; label: Text; name: Text }[];

export interface Indicator {
  id: string;
  type: string;
  params: number[];
  color: number; // position in the palette
}

export interface ChartConfig {
  /** A symbol, or a formula such as "SBITOP / CBX" */
  symbol: string;
  timeframe: string;
  indicators: Indicator[];
  compare: string[];
}

export const newId = () => Math.random().toString(36).slice(2, 10);

/** First palette color that is not used yet */
export function freeColor(indicators: Indicator[], paletteSize: number) {
  const used = new Set(indicators.flatMap((x) =>
    indicatorType(x.type).calls(x.params).map((c) => (x.color + (c.second ? 1 : 0)) % paletteSize)));
  for (let i = 0; i < paletteSize; i++) if (!used.has(i)) return i;
  return indicators.length % paletteSize;
}

/** The id that the evaluator gives to an item: no spaces, and no brackets around everything */
export function itemId(symbol: string): string {
  const id = symbol.replace(/\s/g, "");
  return id.startsWith("(") && closing(id, 0) === id.length - 1 ? itemId(id.slice(1, -1)) : id;
}

/** Place of the bracket that closes the one at `open` */
function closing(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    if (text[i] === ")" && --depth === 0) return i;
  }
  return text.length;
}

/** The script with spaces in place of comments and texts in quotes, so that every other part stays where it is */
const bare = (script: string) => script.replace(/"[^"]*"|#.*/g, (part) => " ".repeat(part.length));

/** Whether a script ends with a chart. Otherwise it is a screen, with a list of results. */
export const hasChart = (script: string) => /\bCHART\b/.test(bare(script));

/** Whether a script tests a strategy on the past */
export const isTest = (script: string) => /\bBACKTEST\b/.test(bare(script));

/** Whether a script needs to know what the user owns. In a strategy test, `gain` and the like are about the test. */
export const usesPortfolio = (script: string) => (isTest(script) ? /\bportfolio\b/ : /\b(portfolio|owned|average_price|gain|share|days_held)\b/).test(bare(script));

/** Name of a calculated value for people: "RSI_14" -> "RSI 14" */
export const readable = (key: string) =>
  key.replace(/\b([A-Z]+)_([\d.,]+)/g, (_, fn, args) => `${fn} ${args.replaceAll(",", " ")}`).replaceAll("_", " ").trim();

const callText = (c: { fn: string; args: number[] }) => `${c.fn}(${c.args.join(", ")})`;

/** Id of an indicator line in the evaluator's response */
export const seriesId = (c: { fn: string; args: number[] }, symbol: string) =>
  `${c.fn}_${c.args.join(",")}_${itemId(symbol)}`;

export function buildScript(config: ChartConfig): string {
  // Indicators apply to the items before them, so comparisons come last
  const calls = config.indicators.flatMap((i) => indicatorType(i.type).calls(i.params).map(callText));
  const items = [config.symbol, ...new Set(calls), ...config.compare];
  return `CHART(items=[${items.join(", ")}], timeframe=${config.timeframe})`;
}

/** Splits at commas that are not inside brackets */
function split(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const c of text) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if (c === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += c;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

/** Reads a script back into toolbar settings; null if it does more than the toolbar can show */
export function parseScript(script: string, paletteSize: number): ChartConfig | null {
  const body = script.trim().match(/^CHART\s*\(([\s\S]*)\)$/)?.[1];
  if (body === undefined || /[&#]/.test(script)) return null;

  let items: string[] | null = null;
  let timeframe = "1d";
  for (const arg of split(body)) {
    const [, name, value] = arg.match(/^(\w+)\s*=\s*([\s\S]+)$/) ?? [];
    if (name === "items" && /^\[[\s\S]*\]$/.test(value)) items = split(value.slice(1, -1));
    else if (name === "timeframe" && TIMEFRAMES.some((t) => t.value === value)) timeframe = value;
    else return null;
  }

  const symbol = items?.[0];
  const keywords = ["stocks", "indexes", "all", "prev", "portfolio"];
  // small letters are fields such as `close`, or a symbol that only the engine reads
  const isSymbol = (s: string) => /^[A-Z\d_]+$/.test(s) && !keywords.includes(s);
  if (!items || !symbol) return null;
  if (!isSymbol(symbol) && !/^\(?\s*[A-Z\d_]+(\s*[-+*/]\s*[A-Z\d_]+)+\s*\)?$/.test(symbol)) return null;

  const indicators: Indicator[] = [];
  let i = 1;
  while (i < items.length && items[i].includes("(")) {
    const rest = items.slice(i).map((s) => s.replace(/\s/g, ""));
    const args = rest[0].match(/^\w+\(([\d.,]*)\)$/)?.[1];
    if (args === undefined) return null;
    const given = args.split(",").filter(Boolean).map(Number);
    // The indicator whose functions match the most items here
    const match = INDICATORS
      .map((type) => {
        const params = type.params.map((p, n) => given[n] ?? p.value);
        const calls = type.calls(params).map((c) => callText(c).replace(/\s/g, ""));
        return { type, params, size: calls.length, ok: calls.every((c, n) => c === rest[n]) };
      })
      .filter((m) => m.ok)
      .sort((a, b) => b.size - a.size)[0];
    if (!match) return null;
    indicators.push({ id: newId(), type: match.type.key, params: match.params, color: freeColor(indicators, paletteSize) });
    i += match.size;
  }

  const compare = items.slice(i);
  if (!compare.every(isSymbol)) return null;
  return { symbol, timeframe, indicators, compare };
}

const yearStart = () => `${new Date().getFullYear()}-01-01`;
export type Country = "si" | "hr";

const yearsAgo = (n: number) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - n);
  return d.toISOString().slice(0, 10);
};

const mainIndex = (only: Country | null) => (only === "hr" ? "CBX" : "SBITOP");

export interface Preset { title: Text; about: Text; code: (only: Country | null) => string; countries?: Country[] }

export const PRESETS: { group: Text; items: Preset[] }[] = [
  {
    group: "Screens",
    items: [
      { title: "All stocks", about: "Sorted by market cap", code: () => "FILTER(items=[stocks], conditions=[price > 0])\n  & SORT(property=market_cap, dir=desc)" },
      { title: "Uptrend", about: "MA 36 above MA 58, lowest RSI first", code: () => "FILTER(items=[stocks], conditions=[MA(36) > MA(58)])\n  & SORT(property=RSI(14), dir=asc)" },
      { title: "Oversold", about: "RSI below 30", code: () => "FILTER(items=[stocks], conditions=[RSI(14) < 30])\n  & SORT(property=RSI(14), dir=asc)" },
      { title: "Quiet Slovenian stocks", about: "Lowest volatility first, often before a move", code: () => "FILTER(items=[stocks], conditions=[country = si])\n  & SORT(property=BBWP(13, 252), dir=asc)", countries: ["si"] },
      { title: "Quiet stocks", about: "Lowest volatility first, often before a move", code: () => "FILTER(items=[stocks], conditions=[price > 0])\n  & SORT(property=BBWP(13, 252), dir=asc)", countries: ["hr"] },
      { title: "Bull and bear", about: "Two groups by trend", code: () => "FILTER(items=[stocks], conditions=[price > 0])\n  & GROUP(conditions=[MA(36) > MA(58)], name=\"Bull trend\")\n  & GROUP(conditions=[MA(36) <= MA(58)], name=\"Bear trend\")" },
    ],
  },
  {
    group: "Portfolio",
    items: [
      { title: "My companies", about: "Lowest RSI first", code: () => "FILTER(items=[portfolio], conditions=[price > 0])\n  & SORT(property=RSI(14), dir=asc)" },
      { title: "Falling trend", about: "What you own with MA 36 below MA 58", code: () => "FILTER(items=[portfolio], conditions=[MA(36) < MA(58)])\n  & SORT(property=change, dir=asc)" },
      { title: "My companies this year", about: "All on one chart, start = 100", code: () => `FILTER(items=[portfolio], conditions=[price > 0])\n  & CHART(from=${yearStart()}, rebase=100)` },
    ],
  },
  {
    group: "Strategy tests",
    items: [
      { title: "The strongest five", about: "Chosen again every month, by distance from MA 200", code: (only) => `BACKTEST(items=[stocks], rank=close / MA(200), hold=5, every=1m,\n  from=${yearsAgo(8)}, against=${mainIndex(only)})` },
      { title: "Trend with a safety net", about: "Buys a rising trend, sells when it ends or after a loss of 15%", code: (only) => `BACKTEST(items=[stocks],\n  buy=[CROSSES_ABOVE(MA(50), MA(200))],\n  sell=[CROSSES_BELOW(MA(50), MA(200)) OR gain < -15],\n  hold=5, from=${yearsAgo(8)}, against=${mainIndex(only)})` },
      { title: "300 € every month", about: "Into the company with the lowest RSI, without selling", code: (only) => `BACKTEST(items=[stocks], rank=RSI(14), dir=asc,\n  add=300, every=1m, from=${yearsAgo(5)}, against=${mainIndex(only)})` },
      { title: "Gold or silver", about: "The stronger of the two, every quarter", code: () => `BACKTEST(items=[GOLD, SILVER], rank=CHANGE(close, 120), hold=1, every=3m, from=${yearsAgo(8)})` },
    ],
  },
  {
    group: "Charts",
    items: [
      { title: "Slovenia this year", about: "Largest stocks and SBITOP, start = 100", code: () => `FILTER(items=[stocks, SBITOP], conditions=[country = si])\n  & SORT(property=market_cap, dir=desc, limit=8)\n  & CHART(from=${yearStart()}, rebase=100)`, countries: ["si"] },
      { title: "Croatia this year", about: "Largest stocks, start = 100", code: () => `FILTER(items=[stocks], conditions=[country = hr])\n  & SORT(property=market_cap, dir=desc, limit=8)\n  & CHART(from=${yearStart()}, rebase=100)`, countries: ["hr"] },
      { title: "Indexes, 3 years", about: "All indexes, start = 100", code: () => `CHART(items=[indexes], from=${yearsAgo(3)}, rebase=100)` },
      { title: "Slovenia / Croatia", about: "Ratio of the main indexes", code: () => "CHART(items=[SBITOP / CBX], timeframe=1w)", countries: ["si", "hr"] },
      { title: "Gold, silver and stocks", about: "With the Slovenian index, start = 100", code: () => `CHART(items=[GOLD, SILVER, SBITOP], from=${yearsAgo(3)}, rebase=100)`, countries: ["si"] },
      { title: "Gold and silver", about: "Three years, start = 100", code: () => `CHART(items=[GOLD, SILVER], from=${yearsAgo(3)}, rebase=100)` },
      { title: "Gold / Silver", about: "How much silver one weight of gold buys", code: () => "CHART(items=[GOLD / SILVER], timeframe=1w)" },
    ],
  },
];

/** Presets that make sense with the countries on the website */
export const presetsFor = (only: Country | null) =>
  PRESETS.map((g) => ({ ...g, items: g.items.filter((p) => (only ? !p.countries || p.countries.join() === only : p.title !== "Quiet stocks")) }));

/** Changes the candle length of a script's chart */
export function withTimeframe(script: string, timeframe: string): string {
  const text = bare(script);
  const put = (from: number, to: number, part: string) => script.slice(0, from) + part + script.slice(to);
  const found = text.match(/timeframe\s*=\s*\w+/);
  if (found) return put(found.index!, found.index! + found[0].length, `timeframe=${timeframe}`);
  const end = text.lastIndexOf("CHART") + 5;
  const open = text.slice(end).match(/^\s*\(/);
  if (!open) return put(end, end, `(timeframe=${timeframe})`);
  const close = closing(text, end + open[0].length - 1);
  const args = text.slice(end + open[0].length, close).trim();
  return put(close, close, `${args && !args.endsWith(",") ? ", " : ""}timeframe=${timeframe}`);
}

export const scriptTimeframe = (script: string) => bare(script).match(/timeframe\s*=\s*(\w+)/)?.[1] ?? "1d";
