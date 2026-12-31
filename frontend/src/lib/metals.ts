/** Gold and silver. Their prices come from the backend in the unit chosen in the settings. */
export type MetalUnit = "oz" | "g";
export type Metal = "GOLD" | "SILVER";
export const isMetal = (symbol: string | null | undefined): symbol is Metal => symbol === "GOLD" || symbol === "SILVER";

let unit: MetalUnit = "oz";
export const getMetalUnit = () => unit;
export const setMetalUnit = (next: MetalUnit) => { unit = next; };

const GRAMS_PER_OUNCE = 31.1034768;
/** How many of the unit `to` are in one `from` */
export const unitsIn = (from: MetalUnit, to: MetalUnit) => (from === to ? 1 : from === "oz" ? GRAMS_PER_OUNCE : 1 / GRAMS_PER_OUNCE);

/**
 * What prices of a symbol, or of a ratio such as "GOLD / SBITOP", are multiplied with when the unit changes.
 * Drawings are saved with prices, so they have to move along.
 */
export function priceFactor(item: string, to: MetalUnit): number {
  const step = to === "g" ? 1 / GRAMS_PER_OUNCE : GRAMS_PER_OUNCE;
  return item.split("/").reduce((f, part, i) => (isMetal(part.trim()) ? (i === 0 ? f * step : f / step) : f), 1);
}
