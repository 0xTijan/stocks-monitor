import { Backtest } from "@/types/types";

/** Growth in percent since the start, without the money that was paid in */
export function growth(values: number[], flows: number[]): number[] {
  let all = 1;
  return values.map((value, i) => {
    const before = (values[i - 1] ?? 0) + flows[i];
    if (before > 0) all *= value / before;
    return (all - 1) * 100;
  });
}

export const years = (dates: string[]) => (Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) / (365.25 * 86_400_000);
/** Percent of the whole time as percent a year. Null for less than a year. */
export const aYear = (percent: number, time: number) => (time < 1 || percent <= -100 ? null : ((1 + percent / 100) ** (1 / time) - 1) * 100);

/** What every company brought, sold or still owned, the most first */
export function gainsOf({ trades, owned }: Backtest): [string, number][] {
  const gains = new Map<string, number>();
  for (const x of trades) if (x.gain !== undefined) gains.set(x.symbol, (gains.get(x.symbol) ?? 0) + x.gain);
  for (const o of owned) gains.set(o.symbol, (gains.get(o.symbol) ?? 0) + o.value - o.cost);
  return [...gains].sort((a, b) => b[1] - a[1]);
}
