const number = (digits: number) =>
  new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
const two = number(2);
const four = number(4);
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 });

export const formatPrice = (v: number) => (Math.abs(v) > 0 && Math.abs(v) < 1 ? four : two).format(v).replace("-", "−");
export const formatCompact = (v: number) => compact.format(v);
export const formatPercent = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${two.format(Math.abs(v))}%`;

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const changeColor = (v: number | null | undefined) =>
  !v ? "text-muted" : v > 0 ? "text-up" : "text-down";

/** Euros; `sign` writes a plus for gains */
export const formatMoney = (v: number, sign = false) => {
  const text = two.format(Math.abs(v));
  const zero = text === "0.00";
  return `${zero ? "" : v < 0 ? "−" : sign ? "+" : ""}€${text}`;
};
const upToSix = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });
export const formatShares = (v: number) => upToSix.format(v);
export const sentenceCase = (text: string) => text.charAt(0) + text.slice(1).toLowerCase();
