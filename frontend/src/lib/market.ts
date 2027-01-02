import { t, Text } from "@/lib/language";
import { Item } from "@/types/types";
import { Instrument } from "./api";
import { formatPercent, formatPrice, formatTwo, withPercent } from "./format";
import { reportWord } from "./reportWords";

export type Period = "week" | "month" | "quarter" | "half" | "ytd" | "year";

export interface Stat {
  symbol: string;
  last: number;
  periods: Record<Period, number | null>;
  /** Highest and lowest close of the past year */
  high: number;
  low: number;
  /** Highest close of all saved prices */
  peak: number;
  /** Closes of the past year, thinned out */
  spark: number[];
}

/** One way to put all companies in order */
export interface Lens {
  id: string;
  /** Completes "The market by ...", unless it is a script */
  name: Text | null;
  /** Above a column */
  short?: Text;
  /** Starts a new part of a long menu */
  part?: Text;
  /** Name of a measure of the user */
  title?: string;
  /** "percent" is a change, with + or −, and "part" a percentage without a sign */
  unit: "percent" | "part" | "number";
  /** Value that separates good from bad */
  middle?: number;
  /** Low values are the interesting ones: they come first, and go to the right of the line */
  lowFirst?: boolean;
  /** What the left and right end of the line mean */
  ends?: [Text, Text];
  /** Where the value comes from: a script expression, or the statistics */
  script?: string;
  value?: (i: Instrument, s: Stat | undefined) => number | null | undefined;
}

/** A calculation with a name, made by the user. It can order the market line and be a column of the lists. */
export interface Measure { id: string; name: string; code: string; unit: Lens["unit"]; middle?: number; lowFirst?: boolean }

const period = (id: Period, name: Text, short: Text): Lens => ({ id, name, short, unit: "percent", middle: 0, value: (_, s) => s?.periods[id] });

export const LENSES: Lens[] = [
  { id: "day", name: "the day’s change", short: "Day", unit: "percent", middle: 0, value: (i) => i.change },
  period("week", "change in a week", "1 week"),
  period("month", "change in a month", "1 month"),
  period("quarter", "change in 3 months", "3 months"),
  period("ytd", "change this year", "This year"),
  period("year", "change in a year", "1 year"),
  { id: "high", name: "distance from the year’s high", short: "Year’s high", unit: "percent", value: (_, s) => s && (s.last / s.high - 1) * 100 },
  { id: "peak", name: "distance from the all-time high", short: "All-time high", unit: "percent", value: (_, s) => s && (s.last / s.peak - 1) * 100 },
  { id: "bbwp", name: "low volatility (BBWP)", short: "BBWP", unit: "number", lowFirst: true, ends: ["Volatile", "Quiet"], script: "BBWP(13, 252)" },
  { id: "rsi", name: "RSI", short: "RSI", unit: "number", middle: 50, script: "RSI(14)" },
  { id: "trend", name: "trend, MA 36 / MA 58", short: "Trend", unit: "number", middle: 1, script: "MA(36) / MA(58)" },
  { id: "pe", part: "From the reports of the companies", name: "price against earnings (P/E)", short: "P/E", unit: "number", lowFirst: true, ends: ["Expensive", "Cheap"], script: "pe" },
  { id: "yield", name: "dividend yield", short: "Yield", unit: "part", script: "dividend_yield" },
  { id: "pb", name: "price against equity (P/B)", short: "P/B", unit: "number", lowFirst: true, ends: ["Expensive", "Cheap"], script: "pb" },
  { id: "ev", name: "price with debt against EBITDA (EV/EBITDA)", short: "EV/EBITDA", unit: "number", lowFirst: true, ends: ["Expensive", "Cheap"], script: "ev_ebitda" },
  { id: "roe", name: "return on equity (ROE)", short: "ROE", unit: "part", script: "roe" },
  { id: "margin", name: "net margin", short: "Net margin", unit: "part", script: "net_margin" },
  { id: "sales", name: "growth of revenue", short: "Growth of revenue", unit: "percent", middle: 0, script: "revenue_growth" },
  { id: "profit", name: "growth of net profit", short: "Growth of net profit", unit: "percent", middle: 0, script: "profit_growth" },
  { id: "debt", name: "net debt against EBITDA", short: "Net debt / EBITDA", unit: "number", lowFirst: true, ends: ["Much debt", "Little debt"], script: "net_debt_ebitda" },
  { id: "payout", name: "share of the profit paid out", short: "Share of the profit paid out", unit: "part", script: "payout" },
];

/** Orders by the business of the companies, for the fundamentals focus */
export const BUSINESS_LENSES = LENSES.filter((l) => l.script && reportWord(l.script));

const customLens = (script: string): Lens => ({ id: `= ${script}`, name: null, unit: "number", script });
export const measureLens = ({ id, name, code, unit, middle, lowFirst }: Measure): Lens =>
  ({ id: `own:${id}`, name: null, title: name, unit, middle, lowFirst, ends: lowFirst && middle === undefined ? ["High", "Low"] : undefined, script: code });
export const lensName = (lens: Lens) => lens.title ?? (lens.name ? t(lens.name) : lens.script!);
export const shortLensName = (lens: Lens) => (lens.short ? t(lens.short) : lensName(lens));
export const allLenses = (measures: Measure[]): Lens[] => [...LENSES, ...measures.map(measureLens)];
/** Undefined when a measure was deleted */
export const findLens = (id: string, measures: Measure[]): Lens | undefined =>
  allLenses(measures).find((l) => l.id === id) ?? (id.startsWith("= ") ? customLens(id.slice(2)) : undefined);

export const MEASURE_START = "SORT(items=[stocks], property=";
export const MEASURE_END = "\n)";
/** `others` are symbols that are not companies, for the lists that show them */
export const lensScript = (expression: string, others: string[] = []) =>
  `FILTER(items=[${["stocks", ...others].join(", ")}], conditions=[price > 0]) & SORT(property=${expression}\n, dir=desc)`;

/** Values that a lens script calculated, by symbol */
export function lensValues(items: Item[]): Map<string, number> {
  const values = new Map<string, number>();
  for (const { item, extra_data } of items) {
    const symbol = "Stock" in item ? item.Stock.symbol : "Index" in item ? item.Index.symbol : null;
    if (!symbol) continue;
    for (const [key, value] of extra_data) {
      // companies without enough prices have no value
      if ((key !== "price" || extra_data.size === 1) && "Number" in value) {
        values.set(symbol, value.Number);
      }
    }
  }
  return values;
}

export const formatLens = (v: number | null | undefined, lens: Lens) =>
  v === null || v === undefined ? "–" : lens.unit === "percent" ? formatPercent(v) : lens.unit === "part" ? withPercent(formatTwo(v)) : formatPrice(v);

/** Color class of a value */
export const lensColor = (v: number | null | undefined, lens: Lens) =>
  v === null || v === undefined || lens.middle === undefined || v === lens.middle ? "text-muted" : (v > lens.middle) !== !!lens.lowFirst ? "text-up" : "text-down";

/** "AD PLASTIK d.d." -> "Ad Plastik" */
export function shortName(name: string): string {
  const plain = name.replace(/,?\s+d\.\s?d\..*$/i, "").trim();
  if (plain !== plain.toUpperCase()) return plain;
  return plain.replace(/\p{L}{4,}/gu, (w) => w[0] + w.slice(1).toLowerCase());
}
