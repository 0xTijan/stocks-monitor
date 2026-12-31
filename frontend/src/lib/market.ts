import { t, Text } from "@/lib/language";
import { Item } from "@/types/types";
import { Instrument } from "./api";
import { formatPercent, formatPrice } from "./format";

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
  unit: "percent" | "number";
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

const period = (id: Period, name: Text): Lens => ({ id, name, unit: "percent", middle: 0, value: (_, s) => s?.periods[id] });

export const LENSES: Lens[] = [
  { id: "day", name: "the day’s change", unit: "percent", middle: 0, value: (i) => i.change },
  period("week", "change in a week"),
  period("month", "change in a month"),
  period("quarter", "change in 3 months"),
  period("ytd", "change this year"),
  period("year", "change in a year"),
  { id: "high", name: "distance from the year’s high", unit: "percent", value: (_, s) => s && (s.last / s.high - 1) * 100 },
  { id: "peak", name: "distance from the all-time high", unit: "percent", value: (_, s) => s && (s.last / s.peak - 1) * 100 },
  { id: "bbwp", name: "low volatility (BBWP)", unit: "number", lowFirst: true, ends: ["Volatile", "Quiet"], script: "BBWP(13, 252)" },
  { id: "rsi", name: "RSI", unit: "number", middle: 50, script: "RSI(14)" },
  { id: "trend", name: "trend, MA 36 / MA 58", unit: "number", middle: 1, script: "MA(36) / MA(58)" },
];

export const customLens = (script: string): Lens => ({ id: `= ${script}`, name: null, unit: "number", script });
export const lensName = (lens: Lens) => (lens.name ? t(lens.name) : lens.script!);
export const findLens = (id: string): Lens =>
  LENSES.find((l) => l.id === id) ?? (id.startsWith("= ") ? customLens(id.slice(2)) : LENSES[0]);

export const lensScript = (expression: string) =>
  `FILTER(items=[stocks], conditions=[price > 0]) & SORT(property=${expression}, dir=desc)`;

/** Values that a lens script calculated, by symbol */
export function lensValues(items: Item[]): Map<string, number> {
  const values = new Map<string, number>();
  for (const { item, extra_data } of items) {
    if (!("Stock" in item)) continue;
    for (const [key, value] of extra_data) {
      // companies without enough prices get the lowest possible number
      if ((key !== "price" || extra_data.size === 1) && "Number" in value && Math.abs(value.Number) < 1e15) {
        values.set(item.Stock.symbol, value.Number);
      }
    }
  }
  return values;
}

export const formatLens = (v: number | null | undefined, lens: Lens) =>
  v === null || v === undefined ? "–" : lens.unit === "percent" ? formatPercent(v) : formatPrice(v);

/** Color class of a value */
export const lensColor = (v: number | null | undefined, lens: Lens) =>
  v === null || v === undefined || lens.middle === undefined || v === lens.middle ? "text-muted" : v > lens.middle ? "text-up" : "text-down";

/** "AD PLASTIK d.d." -> "Ad Plastik" */
export function shortName(name: string): string {
  const plain = name.replace(/,?\s+d\.\s?d\..*$/i, "").trim();
  if (plain !== plain.toUpperCase()) return plain;
  return plain.replace(/\p{L}{4,}/gu, (w) => w[0] + w.slice(1).toLowerCase());
}
