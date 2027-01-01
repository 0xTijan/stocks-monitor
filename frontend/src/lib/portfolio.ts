import { t } from "@/lib/language";
import { isMetal, MetalUnit } from "./metals";

/**
 * All results of a portfolio, calculated from the entries that were typed in and the saved prices.
 * Nothing here depends on the page or the database.
 */
export type EntryType = "buy" | "sell" | "dividend" | "split" | "deposit" | "withdrawal" | "interest" | "fee";

export interface Entry {
  id: number;
  portfolio: number;
  type: EntryType;
  date: string;
  symbol: string | null;
  /** For a split: the number of new shares for each old one */
  shares: number | null;
  price: number | null;
  amount: number | null;
  fees: number;
  note: string;
  /** The unit a weight of gold or silver was typed in. `shares` and `price` are in the unit of the settings. */
  unit?: MetalUnit | null;
}
export type NewEntry = Omit<Entry, "id">;
/** Without `cash`, only the companies count: money comes in and goes out with each trade */
export interface Portfolio { id: number; name: string; cash: boolean }
export interface Company { symbol: string; name: string; sector: string | null; mic: string; visible: boolean }
export interface Series { dates: string[]; closes: number[] }
export interface Split { symbol: string; date: string; ratio: number }

export interface PortfolioData {
  portfolios: Portfolio[];
  entries: Entry[];
  companies: Company[];
  /** As paid on the day, not adjusted for splits */
  prices: Record<string, Series>;
  indexes: Record<string, Series>;
  splits: Split[];
}

export interface Holding {
  symbol: string;
  shares: number;
  /** What the shares that are still owned cost, with fees */
  cost: number;
  price: number;
  /** The price comes from a trade of the user, because none are saved for this company */
  estimated: boolean;
  /** Profit of sold shares, against the average price */
  realized: number;
  dividends: number;
  /** Per day of the track: worth, and money that went into the company (or came out, when negative) */
  values: number[];
  flows: number[];
}

export type Issue =
  | { kind: "shares"; entry: Entry; owned: number }
  | { kind: "cash"; portfolio: number; date: string; amount: number };

export interface Track {
  dates: string[];
  /** Last day with prices */
  last: number;
  values: number[];
  /** Money put in that day, minus money taken out */
  flows: number[];
  /** All that came in, also when some went out on the same day */
  inflows: number[];
  /** Gain until the evening of what was bought that day */
  fresh: number[];
  /** Value of the shares received for free (bought at 0): money from outside, not a gain in percent */
  gifts: number[];
  holdings: Holding[];
  cash: number;
  tracksCash: boolean;
  interest: number;
  fees: number;
  issues: Issue[];
}

const EPSILON = 1e-6;
/** Less than this is nothing. A weight can be typed in one unit and sold in the other, which leaves a crumb. */
export const crumb = (symbol: string | null) => (isMetal(symbol) ? 1e-4 : EPSILON);
const DAY = 86_400_000;
const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;

// On one day, shares arrive before they are sold
const ORDER: EntryType[] = ["split", "deposit", "interest", "buy", "dividend", "sell", "fee", "withdrawal"];
const inOrder = (a: Entry, b: Entry) =>
  a.date.localeCompare(b.date) || ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.id - b.id;

/** Splits found in the prices, unless the portfolio has its own entry for them */
export function splitsFor(data: PortfolioData, entries: Entry[]): Split[] {
  const own = entries.filter((e) => e.type === "split");
  return data.splits.filter((s) => !own.some((e) => e.symbol === s.symbol && Math.abs(days(e.date, s.date)) <= 10));
}

/** What an entry does to the cash. Deposits and withdrawals are handled apart. */
const cashEffect = (e: Entry) => {
  switch (e.type) {
    case "buy": return -(e.shares! * e.price! + e.fees);
    case "sell": return e.shares! * e.price! - e.fees;
    case "dividend": return e.amount! - e.fees;
    case "interest": return e.amount!;
    case "fee": return -e.amount!;
    default: return 0;
  }
};

/** Shares owned at the end of a day, leaving out one entry (the one being edited) */
export function sharesOn(data: PortfolioData, portfolio: number, symbol: string, date: string, without?: number): number {
  const all = data.entries.filter((e) => e.portfolio === portfolio);
  const mine = all.filter((e) => e.symbol === symbol && e.date <= date && e.id !== without);
  const splits = splitsFor(data, all).filter((s) => s.symbol === symbol && s.date <= date)
    .map((s): Entry => ({ id: 0, portfolio, type: "split", date: s.date, symbol, shares: s.ratio, price: null, amount: null, fees: 0, note: "" }));
  return [...mine, ...splits].sort(inOrder).reduce((n, e) =>
    e.type === "buy" ? n + e.shares! : e.type === "sell" ? Math.max(0, n - e.shares!) : e.type === "split" ? n * e.shares! : n, 0);
}

/** Follows portfolios day by day. `ids` are the portfolios to add together. */
export function track(data: PortfolioData, ids: number[]): Track | null {
  const chosen = data.portfolios.filter((p) => ids.includes(p.id));
  const used = data.entries.filter((e) => ids.includes(e.portfolio));
  if (used.length === 0) return null;

  const start = used.reduce((min, e) => (e.date < min ? e.date : min), used[0].date);
  const symbols = [...new Set(used.flatMap((e) => e.symbol ?? []))];
  const priceDays = new Set([...symbols.map((s) => data.prices[s]), ...Object.values(data.indexes)]
    .flatMap((s) => s?.dates ?? []).filter((d) => d >= start));
  // a split can fall on a holiday
  const splitDays = data.splits.flatMap((s) => (symbols.includes(s.symbol) && s.date >= start ? [s.date] : []));
  const dates = [...new Set([...priceDays, ...used.map((e) => e.date), ...splitDays])].sort();
  const last = dates.findLastIndex((d) => priceDays.has(d));
  const zeros = () => dates.map(() => 0);

  const closes = new Map(symbols.map((s) => {
    const { dates: d = [], closes: c = [] } = data.prices[s] ?? {};
    return [s, new Map(d.map((date, i) => [date, c[i]]))];
  }));
  const before = (symbol: string, date: string) => {
    const { dates: d = [], closes: c = [] } = data.prices[symbol] ?? {};
    return c[d.findLastIndex((x) => x < date)];
  };

  const result: Track = {
    dates, last: last < 0 ? dates.length - 1 : last, values: zeros(), flows: zeros(), inflows: zeros(), fresh: zeros(), gifts: zeros(),
    holdings: symbols.map((symbol) => ({ symbol, shares: 0, cost: 0, price: 0, estimated: closes.get(symbol)!.size === 0, realized: 0, dividends: 0, values: zeros(), flows: zeros() })),
    cash: 0, tracksCash: chosen.some((p) => p.cash), interest: 0, fees: 0, issues: [],
  };
  const holdings = new Map(result.holdings.map((h) => [h.symbol, h]));

  for (const portfolio of chosen) {
    const entries = used.filter((e) => e.portfolio === portfolio.id).sort(inOrder);
    const splits = splitsFor(data, entries);
    const positions = new Map<string, { shares: number; cost: number; price: number | undefined }>();
    let cash = 0;
    let shortSince: string | null = null;
    let short = 0;
    let next = 0;

    dates.forEach((date, i) => {
      const bought: Entry[] = [];
      const outside = (amount: number) => {
        result.flows[i] += amount;
        if (amount > 0) result.inflows[i] += amount;
      };
      const split = (symbol: string, ratio: number) => {
        const p = positions.get(symbol);
        if (!p) return;
        p.shares *= ratio;
        if (p.price !== undefined) p.price /= ratio; // until a new price arrives
      };
      for (const s of splits) if (s.date === date) split(s.symbol, s.ratio);

      for (; next < entries.length && entries[next].date === date; next++) {
        const e = entries[next];
        const effect = cashEffect(e);
        if (e.type === "deposit" || e.type === "withdrawal") {
          if (!portfolio.cash) continue;
          const amount = e.type === "deposit" ? e.amount! : -e.amount!;
          cash += amount;
          outside(amount);
        } else if (portfolio.cash) cash += effect;
        else if (effect !== 0) outside(-effect);

        if (e.type === "interest") result.interest += e.amount!;
        if (e.type === "fee") result.fees += e.amount!;
        if (!e.symbol) continue;

        const h = holdings.get(e.symbol)!;
        const p = positions.get(e.symbol) ?? { shares: 0, cost: 0, price: before(e.symbol, date) };
        positions.set(e.symbol, p);
        h.flows[i] -= effect;
        // without saved prices, the last trade is the best guess; free shares take the price of the next one
        if (h.estimated && e.price) p.price = e.price;
        if (e.type === "split") split(e.symbol, e.shares!);
        if (e.type === "dividend") h.dividends += effect;
        if (e.type === "buy") {
          p.shares += e.shares!;
          p.cost -= effect;
          p.price ??= e.price || (entries.slice(next).find((x) => x.symbol === e.symbol && x.price)?.price ?? 0);
          bought.push(e);
        }
        if (e.type === "sell") {
          const owned = Math.min(p.shares, e.shares!);
          if (e.shares! - p.shares > crumb(e.symbol)) result.issues.push({ kind: "shares", entry: e, owned: p.shares });
          const cost = p.shares > 0 ? (p.cost * owned) / p.shares : 0;
          // shares that were never bought here bring no profit
          h.realized += effect - cost - (e.shares! - owned) * e.price!;
          p.shares -= owned;
          p.cost -= cost;
          if (p.shares < crumb(e.symbol)) p.shares = p.cost = 0;
        }
      }

      if (cash < -0.005) {
        shortSince ??= date;
        short = Math.max(short, -cash);
      }
      result.values[i] += cash;
      for (const [symbol, p] of positions) {
        p.price = closes.get(symbol)!.get(date) ?? p.price;
        const value = p.shares * (p.price ?? 0);
        result.values[i] += value;
        holdings.get(symbol)!.values[i] += value;
      }
      for (const e of bought) {
        const value = e.shares! * positions.get(e.symbol!)!.price!;
        if (e.price === 0) result.gifts[i] += value;
        else result.fresh[i] += value + cashEffect(e);
      }
    });

    result.cash += cash;
    if (shortSince) result.issues.push({ kind: "cash", portfolio: portfolio.id, date: shortSince, amount: short });
    for (const [symbol, p] of positions) {
      const h = holdings.get(symbol)!;
      h.shares += p.shares;
      h.cost += p.cost;
      h.price = p.price ?? 0;
    }
  }
  return result;
}

export const sum = (values: number[], from = 0) => values.slice(from).reduce((a, b) => a + b, 0);
export const holdingValue = (h: Holding) => h.shares * h.price;
/** Gain of the last trading day */
export const dayGain = (values: number[], flows: number[], last: number) => values[last] - (values[last - 1] ?? 0) - flows[last];

export type Period = "1M" | "3M" | "YTD" | "1Y" | "3Y" | "5Y" | "All";
export const PERIODS: Period[] = ["1M", "3M", "YTD", "1Y", "3Y", "5Y", "All"];

/** Position of the day whose value a period starts from; -1 is before the first entry */
export function periodStart(t: Track, period: Period): number {
  if (period === "All") return -1;
  const d = new Date(`${t.dates[t.dates.length - 1]}T00:00:00Z`);
  if (period === "YTD") d.setUTCMonth(0, 0);
  else {
    const day = d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() - { "1M": 1, "3M": 3, "1Y": 12, "3Y": 36, "5Y": 60 }[period]);
    if (d.getUTCDate() !== day) d.setUTCDate(0); // 31 March minus a month
  }
  const from = d.toISOString().slice(0, 10);
  return t.dates.findLastIndex((x) => x <= from);
}

/**
 * Return in percent for every day after `start`, as if no money had come in or gone out (time-weighted).
 * This is the number that can be compared with an index.
 */
export function returns(t: Track, start: number): number[] {
  let growth = 1;
  return t.dates.slice(start + 1).map((_, k) => {
    const i = start + 1 + k;
    const before = i > 0 ? Math.max(0, t.values[i - 1]) : 0;
    const gain = t.values[i] - (i > 0 ? t.values[i - 1] : 0) - t.flows[i] - t.gifts[i];
    const grow = (part: number, of: number) => { if (of > 0.005) growth *= Math.max(0, 1 + part / of); };
    if (before < t.inflows[i] * 0.01) grow(gain, before + t.inflows[i] + t.gifts[i]);
    else {
      // what was there in the morning, then what was bought during the day
      const old = gain - t.fresh[i];
      grow(old, before);
      grow(t.fresh[i], before + old + Math.max(0, t.flows[i]) + t.gifts[i]);
    }
    return (growth - 1) * 100;
  });
}

export type CandleSize = "day" | "week" | "month";
export interface Candle { time: string; open: number; high: number; low: number; close: number }

const candleOf = (date: string, size: CandleSize) => {
  if (size === "day") return date;
  if (size === "month") return date.slice(0, 7);
  const day = Date.parse(date) / DAY;
  return String(day - ((day + 3) % 7)); // the Monday; 1 January 1970 was a Thursday
};

/**
 * Candles from one value per day. Money that came from outside moves a candle up as a whole instead of making it
 * longer, so its body is what was really gained or lost.
 */
export function candles(dates: string[], values: number[], before: number, size: CandleSize, outside?: number[]): Candle[] {
  const all: Candle[] = [];
  let open = before;
  for (let from = 0, to; from < dates.length; from = to) {
    to = from + 1;
    while (to < dates.length && candleOf(dates[to], size) === candleOf(dates[from], size)) to++;
    const close = values[to - 1];
    let [high, low, later] = [close, close, 0];
    for (let i = to - 1; i >= from; i--) {
      high = Math.max(high, values[i] + later);
      low = Math.min(low, values[i] + later);
      later += outside?.[i] ?? 0;
    }
    open += later;
    all.push({ time: dates[to - 1], open, high: Math.max(high, open), low: Math.min(low, open), close });
    open = close;
  }
  return all;
}

/** Return of an index over the same days; null when its prices start later */
export function indexReturns(series: Series | undefined, dates: string[], start: number): number[] | null {
  if (!series || series.dates.length === 0) return null;
  const first = start < 0 ? dates[0] : dates[start];
  let at = series.dates.findLastIndex((d) => (start < 0 ? d < first : d <= first));
  if (at < 0) {
    if (days(first, series.dates[0]) > 7) return null;
    at = 0;
  }
  const base = series.closes[at];
  return dates.slice(start + 1).map((date) => {
    while (at + 1 < series.dates.length && series.dates[at + 1] <= date) at++;
    return (series.closes[at] / base - 1) * 100;
  });
}

/** Yearly return on the money that was really invested, by date (money-weighted) */
export function yearlyReturn(t: Pick<Track, "dates" | "flows" | "values">, start: number): number | null {
  const end = t.dates.length - 1;
  const first = Math.max(0, start);
  if (days(t.dates[first], t.dates[end]) < 365) return null;
  const moves = t.flows.flatMap((f, i) => (i > start && f !== 0 ? [{ years: days(t.dates[i], t.dates[end]) / 365.25, amount: f }] : []));
  if (start >= 0) moves.push({ years: days(t.dates[start], t.dates[end]) / 365.25, amount: t.values[start] });
  const worth = (rate: number) => moves.reduce((s, m) => s + m.amount * (1 + rate) ** m.years, 0) - t.values[end];
  let [low, high] = [-0.9999, 10];
  if (worth(low) * worth(high) > 0) return null;
  for (let i = 0; i < 100; i++) {
    const middle = (low + high) / 2;
    if (worth(low) * worth(middle) <= 0) high = middle;
    else low = middle;
  }
  return ((low + high) / 2) * 100;
}

/** Deepest fall from a high, and the yearly size of the ups and downs, from daily returns in percent */
export function risk(dates: string[], percent: number[]) {
  let peak = 1;
  let peakDate = dates[0];
  let fall = { percent: 0, from: dates[0], to: dates[0] };
  const steps: number[] = [];
  percent.forEach((p, i) => {
    const growth = 1 + p / 100;
    if (i > 0 && percent[i - 1] > -100) steps.push(Math.log(Math.max(growth, 1e-9) / (1 + percent[i - 1] / 100)));
    if (growth >= peak) { peak = growth; peakDate = dates[i]; }
    else if ((growth / peak - 1) * 100 < fall.percent) fall = { percent: (growth / peak - 1) * 100, from: peakDate, to: dates[i] };
  });
  const mean = sum(steps) / (steps.length || 1);
  const deviation = Math.sqrt(sum(steps.map((s) => (s - mean) ** 2)) / Math.max(1, steps.length - 1));
  return { fall, volatility: steps.length < 20 ? null : deviation * Math.sqrt(252) * 100 };
}

/** Return of each month and year, newest year first */
export function calendarReturns(dates: string[], percent: number[]) {
  const years = new Map<number, { months: (number | null)[]; year: number }>();
  let monthBase = 1;
  let yearBase = 1;
  dates.forEach((date, i) => {
    const [y, m] = date.split("-").map(Number);
    const growth = 1 + percent[i] / 100;
    const row = years.get(y) ?? { months: Array<number | null>(12).fill(null), year: 0 };
    years.set(y, row);
    row.months[m - 1] = monthBase > 0 ? (growth / monthBase - 1) * 100 : null;
    row.year = yearBase > 0 ? (growth / yearBase - 1) * 100 : 0;
    const next = dates[i + 1];
    if (next?.slice(0, 7) !== date.slice(0, 7)) monthBase = growth;
    if (next?.slice(0, 4) !== date.slice(0, 4)) yearBase = growth;
  });
  return [...years].map(([y, r]) => ({ name: y, ...r })).reverse();
}

/**
 * "1.234,56", "1,234.56" and "12,5" are all numbers here. "1.250" can mean two things: `whole` reads it as a thousand,
 * which suits amounts and shares, but not prices.
 */
export function parseNumber(text: string, whole = false): number | null {
  const t = text.replace(/[\s€']/g, "");
  if (!/^\d*([.,]\d*)*$/.test(t) || !/\d/.test(t)) return null;
  const decimal = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
  if (decimal < 0) return Number(t);
  const mark = t[decimal];
  if (whole && /^[1-9]\d{0,2}[.,]\d{3}$/.test(t)) return Number(t.replace(mark, ""));
  // the same mark twice only separates thousands
  if (t.split(mark).length > 2) return t.includes(mark === "." ? "," : ".") ? null : Number(t.replaceAll(mark, ""));
  return Number(`${t.slice(0, decimal).replace(/[.,]/g, "")}.${t.slice(decimal + 1) || 0}`);
}

/** What is owned of one item, for the words `owned`, `gain` and so on in scripts */
export interface Position {
  symbol: string;
  owned: number;
  average_price: number;
  /** Against the average price, in % */
  gain: number | null;
  /** Part of the whole portfolio with its cash, in % */
  share: number | null;
  /** Since the first of the shares that are still owned */
  days_held: number;
}

export function positions(t: Track): Position[] {
  // missing cash is a debt, not a part of the total
  const total = t.values[t.values.length - 1] - Math.min(0, t.cash);
  return t.holdings.filter((h) => h.shares > 0).map((h) => {
    const value = holdingValue(h);
    const since = h.values.findLastIndex((v) => v <= 0) + 1;
    return {
      symbol: h.symbol,
      owned: h.shares,
      average_price: h.cost / h.shares,
      gain: h.cost > 0 ? (value / h.cost - 1) * 100 : null,
      share: total > 0 ? (value / total) * 100 : null,
      days_held: days(t.dates[Math.min(since, t.dates.length - 1)], t.dates[t.dates.length - 1]),
    };
  }).sort((a, b) => a.symbol.localeCompare(b.symbol));
}
