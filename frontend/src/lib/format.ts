import { getLanguage, Language, shareWord } from "./language";
import { getMetalUnit, isMetal, MetalUnit } from "./metals";

// Slovenian writes 1.234,56 € and 5,20 %, with a space that does not break
const FORMATS = Object.fromEntries((["en", "sl"] as const).map((language) => {
  const locale = language === "sl" ? "sl-SI" : "en-US";
  // Slovenian would write 1000 but 10.000, which looks uneven in a column
  const useGrouping = "always" as unknown as boolean;
  const digits = (min: number, max = min) => new Intl.NumberFormat(locale, { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping });
  return [language, {
    zero: digits(0), one: digits(1), two: digits(2), four: digits(4), upToSix: digits(0, 6),
    compact: new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 2 }),
  }];
})) as Record<Language, Record<"zero" | "one" | "two" | "four" | "upToSix" | "compact", Intl.NumberFormat>>;
const use = () => FORMATS[getLanguage()];
const inSlovenian = () => getLanguage() === "sl";

export const withPercent = (text: string | number) => (inSlovenian() ? `${text}\u00a0%` : `${text}%`);
export const withEuro = (text: string) => (inSlovenian() ? `${text}\u00a0€` : `€${text}`);

export const formatPrice = (v: number) => (Math.abs(v) > 0 && Math.abs(v) < 1 ? use().four : use().two).format(v).replace("-", "−");
export const formatTwo = (v: number) => use().two.format(v).replace("-", "−");
/** With a fixed number of decimals */
export const formatDigits = (v: number, digits: 0 | 1 | 2) => use()[(["zero", "one", "two"] as const)[digits]].format(v).replace("-", "−").replace(/^−(?=[0.,]+$)/, "");
export const formatCompact = (v: number) => use().compact.format(v);
export const formatPercent = (v: number) => withPercent(`${v > 0 ? "+" : v < 0 ? "−" : ""}${use().two.format(Math.abs(v))}`);
/** One decimal, without a sign */
export const formatOne = (v: number) => use().one.format(Math.abs(v));

const date = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString(inSlovenian() ? "sl-SI" : "en-GB", { ...options, timeZone: "UTC" });
/** The date of a moment where the user is, as it is written in the data */
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const formatDate = (iso: string) => date(iso, { day: "numeric", month: "short", year: "numeric" });
export const formatMonth = (iso: string) => date(iso, { month: "short", year: "numeric" });
export const monthNames = () => Array.from({ length: 12 }, (_, i) => date(`2025-${String(i + 1).padStart(2, "0")}-01`, { month: "short" }));
/** Dates and percentages on the axes of a chart */
export const chartLocale = () => ({
  ...(inSlovenian() ? { locale: "sl-SI", dateFormat: "dd. MMM yyyy" } : { dateFormat: "dd MMM yyyy" }),
  percentageFormatter: (v: number) => formatPercent(v).replace("+", ""),
});

export const changeColor = (v: number | null | undefined) =>
  !v ? "text-muted" : v > 0 ? "text-up" : "text-down";

/** Euros; `sign` writes a plus for gains */
export const formatMoney = (v: number, sign = false) => {
  const zero = Math.abs(v) < 0.005;
  return `${zero ? "" : v < 0 ? "−" : sign ? "+" : ""}${withEuro(use().two.format(Math.abs(v)))}`;
};
export const formatShares = (v: number) => use().upToSix.format(v);
/** "3", or "10 g" for gold and silver */
export const formatOwned = (symbol: string | null, v: number, unit: MetalUnit = getMetalUnit()) => (isMetal(symbol) ? `${formatShares(v)}\u00a0${unit}` : formatShares(v));
/** "3 shares", or "10 g" for gold and silver */
export const countShares = (symbol: string | null, v: number, of = false) => (isMetal(symbol) ? formatOwned(symbol, v) : `${formatShares(v)} ${shareWord(v, of)}`);
/** What stands after a price of gold and silver */
export const perUnit = (symbol: string) => (isMetal(symbol) ? `\u00a0€/${getMetalUnit()}` : "");
export const sentenceCase = (text: string) => text.charAt(0) + text.slice(1).toLowerCase();
/** A number as it is typed in a form */
export const typed = (v: number | null | undefined) => {
  if (v === null || v === undefined) return "";
  // 1.234 would be read as a thousand
  const text = String(v).replace(/^([1-9]\d{0,2}\.\d{3})$/, "$10");
  return inSlovenian() ? text.replace(".", ",") : text;
};
