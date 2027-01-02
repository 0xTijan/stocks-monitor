// What the window of a company shows: the numbers of its yearly reports, and what follows from them
import type { Instrument, Reported } from "./api";
import { formatDigits, formatPrice, withEuro, withPercent } from "./format";
import { getLanguage, t, Text } from "./language";

export type Kind = "company" | "bank" | "insurer";
/** As in backend/src/helpers/fundamentals.ts */
export type Main =
  | "revenue" | "operating_profit" | "depreciation" | "profit_before_tax" | "profit" | "owners_profit"
  | "assets" | "current_assets" | "cash" | "equity" | "owners_equity" | "liabilities" | "current_liabilities" | "debt" | "leases"
  | "operating_cash" | "investments" | "dividends_paid";
export type Part = "income" | "balance" | "cash";
export interface StatementLine { part: Part; name: string; label: string; depth: number; value: number }
export interface YearNumbers {
  year: number; kind: Kind; /** In which the report was written. All numbers here are in euros. */ currency: string;
  /** Null when everything of this year was typed in */
  published: string | null; source: string | null;
  main: Partial<Record<Main, number>>; lines: StatementLine[]; /** What the user typed in */ typed: Main[];
  /** Those that others than the company itself owned, as shares of today */ shares: number | null;
}

/** Everything known at one time: the end of a year, or today */
export interface Moment {
  year: number | "today"; kind: Kind; main: YearNumbers["main"]; typed: Main[];
  eps: number | null; /** Of one year, for one share */ dividends: number | null; price: number | null; shares: number | null;
  before: Moment | null;
}

export const has = (v: number | null | undefined): v is number => v !== null && v !== undefined;
/** A part, when both are known and it means something: a company with negative equity has no return on it */
const ratio = (a: number | null | undefined, b: number | null | undefined) => (has(a) && has(b) && b > 0 ? a / b : null);
const percent = (a: number | null | undefined, b: number | null | undefined) => { const r = ratio(a, b); return r === null ? null : r * 100; };
const growth = (pick: (m: Moment) => number | null | undefined) => (m: Moment) => {
  const [now, before] = [pick(m), m.before && pick(m.before)];
  return has(now) && has(before) && before > 0 && now >= 0 ? (now / before - 1) * 100 : null;
};

export const ebitda = ({ main }: Moment) => (has(main.operating_profit) && has(main.depreciation) ? main.operating_profit + main.depreciation : null);
export const netDebt = ({ main }: Moment) => (has(main.debt) && has(main.cash) ? main.debt + (main.leases ?? 0) - main.cash : null);
const freeCash = ({ main }: Moment) => (has(main.operating_cash) && has(main.investments) ? main.operating_cash - main.investments : null);
const marketValue = ({ price, shares }: Moment) => (has(price) && has(shares) ? price * shares : null);
/** What the whole company would cost: its shares, its net debt, and the part of others in its subsidiaries */
const enterprise = (m: Moment) => {
  const [value, debt] = [marketValue(m), netDebt(m)];
  return has(value) && has(debt) ? value + debt + (m.main.equity ?? 0) - (m.main.owners_equity ?? m.main.equity ?? 0) : null;
};

export type Unit = "money" | "share" | "percent" | "change" | "times";
export interface Row {
  key: string; label: Text; about: Text; unit: Unit; of: (m: Moment) => number | null;
  /** Set when it stands in the report itself, and can be corrected */
  main?: Main;
  only?: Kind[];
  /** Below zero is nothing bad */
  neutral?: boolean;
}
const main = (name: Main, label: Text, about: Text, only?: Kind[]): Row => ({ key: name, main: name, label, about, unit: "money", of: (m) => m.main[name] ?? null, only });
const COMPANY: Kind[] = ["company"];
const NOT_BANK: Kind[] = ["company", "insurer"];
export interface Group { title: Text; rows: Row[] }

export const VALUATION: Group[] = [
  { title: "Price of the company", rows: [
    { key: "market_value", label: "Market value", about: "What all shares cost together: the price times the number of shares, without those that the company itself owns.", unit: "money", of: marketValue },
    { key: "pe", label: "P/E", about: "Price ÷ earnings per share. How many years of today's profit you pay for. A company with a loss has none.", unit: "times", of: (m) => ratio(m.price, m.eps) },
    { key: "pb", label: "P/B", about: "Market value ÷ equity of the owners. Below 1, the shares cost less than what is written in the books.", unit: "times", of: (m) => ratio(marketValue(m), m.main.owners_equity) },
    { key: "ps", label: "P/S", about: "Market value ÷ revenue. Useful when the profit of a year says little.", unit: "times", of: (m) => ratio(marketValue(m), m.main.revenue), only: COMPANY },
    { key: "ev_ebitda", label: "EV/EBITDA", about: "Market value with the net debt ÷ EBITDA. Fair between companies with much and with little debt.", unit: "times", of: (m) => ratio(enterprise(m), ebitda(m)), only: COMPANY },
  ] },
  { title: "What you get for it", rows: [
    { key: "dividend_yield", label: "Dividend yield", about: "Dividends of one year ÷ price, before tax.", unit: "percent", of: (m) => percent(m.dividends, m.price) },
    { key: "earnings_yield", label: "Earnings yield", about: "Earnings per share ÷ price: P/E turned around, so that it can be compared with the interest of a bank.", unit: "percent", of: (m) => percent(m.eps, m.price) },
    { key: "fcf_yield", label: "Free cash flow yield", about: "Free cash flow ÷ market value: the money that is really left, compared with the price.", unit: "percent", of: (m) => percent(freeCash(m), marketValue(m)), only: COMPANY },
  ] },
];

export const RESULTS: Group[] = [
  { title: "Sales and profit", rows: [
    main("revenue", "Revenue", "Everything sold in the year, before any costs.", COMPANY),
    main("revenue", "Interest and fees", "What a bank earns with interest and fees, after those that it pays itself. Banks have no sales.", ["bank"]),
    main("revenue", "Insurance revenue", "What customers paid for the insurance of this year.", ["insurer"]),
    { key: "revenue_growth", label: "Growth of revenue", about: "Compared with the year before.", unit: "change", of: growth((m) => m.main.revenue) },
    main("operating_profit", "Operating profit", "What is left after the costs of the business, before interest and taxes. Also called EBIT.", NOT_BANK),
    main("depreciation", "Depreciation", "Buildings, machines and software lose value each year. It is a cost, but nobody is paid for it."),
    { key: "ebitda", label: "EBITDA", about: "Operating profit + depreciation: roughly what the business earns in cash.", unit: "money", of: ebitda, only: COMPANY },
    main("profit_before_tax", "Profit before tax", "After interest, before the tax on profit."),
    main("owners_profit", "Net profit", "What is left for the shareholders after all costs and taxes."),
    { key: "profit_growth", label: "Growth of net profit", about: "Compared with the year before. With a loss in one of the two it says nothing, so it is empty.", unit: "change", of: growth((m) => m.main.owners_profit) },
    main("profit", "Net profit of the whole group", "Also counts what belongs to other owners of its subsidiaries."),
    { key: "eps", label: "Earnings per share", about: "Net profit for one share, as published. Shares that were split count as today's shares.", unit: "share", of: (m) => m.eps },
  ] },
  { title: "How much stays", rows: [
    { key: "operating_margin", label: "Operating margin", about: "Operating profit ÷ revenue: how much stays from every 100 € sold.", unit: "percent", of: (m) => percent(m.main.operating_profit, m.main.revenue), only: COMPANY },
    { key: "net_margin", label: "Net margin", about: "Net profit ÷ revenue, after all costs and taxes.", unit: "percent", of: (m) => percent(m.main.owners_profit, m.main.revenue), only: NOT_BANK },
    { key: "roe", label: "Return on equity (ROE)", about: "Net profit ÷ equity of the owners at the end of the year: what the company earns with the money of its owners.", unit: "percent", of: (m) => percent(m.main.owners_profit, m.main.owners_equity) },
    { key: "roa", label: "Return on assets (ROA)", about: "Net profit ÷ everything the bank has. Above 1 % is good for a bank.", unit: "percent", of: (m) => percent(m.main.owners_profit, m.main.assets), only: ["bank"] },
  ] },
  { title: "Cash", rows: [
    main("operating_cash", "Cash from the business", "The money that really came in during the year. A profit without it is only on paper."),
    main("investments", "Investments", "Paid for buildings, machines and software."),
    { key: "free_cash", label: "Free cash flow", about: "Cash from the business − investments: what is left for dividends, debts and new companies.", unit: "money", of: freeCash, only: COMPANY },
  ] },
];

export const BALANCE: Group[] = [
  { title: "What the company has", rows: [
    main("assets", "Assets", "Everything the company has: buildings, goods, money, and what others owe it."),
    main("current_assets", "Current assets", "The part that turns into money within a year: goods, unpaid bills of customers, cash.", COMPANY),
    main("cash", "Cash", "Money in the bank and what can be turned into it right away."),
  ] },
  { title: "Where the money comes from", rows: [
    main("equity", "Equity", "Assets − liabilities: what would belong to the owners if everything were sold and paid."),
    main("owners_equity", "Equity of the owners", "Without the part that belongs to other owners of its subsidiaries."),
    main("liabilities", "Liabilities", "Everything the company owes."),
    main("current_liabilities", "Current liabilities", "What has to be paid within a year.", COMPANY),
    main("debt", "Debt", "Loans and bonds, which cost interest.", COMPANY),
    main("leases", "Leases", "Rent that has already been agreed on. Not every report shows it by itself.", COMPANY),
  ] },
  { title: "How safe it is", rows: [
    { key: "net_debt", label: "Net debt", about: "Debt + leases − cash. Below zero, the company has more money than debt.", unit: "money", of: netDebt, only: COMPANY, neutral: true },
    { key: "net_debt_ebitda", label: "Net debt / EBITDA", about: "In how many years the business could pay its debt. Up to 3 is usual, more is risky.", unit: "times", of: (m) => ratio(netDebt(m), ebitda(m)), only: COMPANY, neutral: true },
    { key: "equity_ratio", label: "Equity ratio", about: "Equity ÷ assets: how much of everything was paid with the money of the owners. Banks and insurers work with the money of their customers, so theirs is low.", unit: "percent", of: (m) => percent(m.main.equity, m.main.assets) },
    { key: "current_ratio", label: "Current ratio", about: "Current assets ÷ current liabilities. Above 1, there is enough to pay the bills of the next year.", unit: "times", of: (m) => ratio(m.main.current_assets, m.main.current_liabilities), only: COMPANY },
  ] },
];

export const DIVIDENDS: Group[] = [
  { title: "Dividends by year", rows: [
    { key: "dividend", label: "Dividend for one share", about: "All dividends of the year together, before tax. A dividend counts from the first day without it.", unit: "share", of: (m) => m.dividends },
    { key: "dividend_growth", label: "Growth of the dividend", about: "Compared with the year before.", unit: "change", of: growth((m) => m.dividends) },
    { key: "payout", label: "Share of the profit", about: "Dividends of the year ÷ earnings per share of the same year. Above 100 %, more was paid than earned.", unit: "percent", of: (m) => percent(m.dividends, m.eps) },
    { key: "dividend_yield", label: "Dividend yield", about: "Dividends of one year ÷ price, before tax.", unit: "percent", of: (m) => percent(m.dividends, m.price) },
    main("dividends_paid", "Dividends paid", "What the company paid to all shareholders during the year, from the statement of cash flows."),
  ] },
];

export const rowsFor = (groups: Group[], kind: Kind) => groups.map((g) => ({ ...g, rows: g.rows.filter((r) => !r.only || r.only.includes(kind)) })).filter((g) => g.rows.length > 0);

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
/** `day` years earlier */
const yearsBefore = (day: string, n: number) => `${Number(day.slice(0, 4)) - n}${day.slice(4)}`;

/** The years with any numbers, the newest first */
export function moments(years: YearNumbers[], reported: Reported, closes: Record<string, number>): Moment[] {
  const kind = years[0]?.kind ?? "company";
  const thisYear = new Date().getFullYear();
  const all: Moment[] = [...years].reverse().map((y) => ({
    year: y.year, kind, main: y.main, typed: y.typed, price: closes[y.year] ?? null, shares: y.shares, before: null, ...perShare(y.year, reported, thisYear),
  }));
  all.forEach((m, i) => { if (all[i - 1]?.year === (m.year as number) - 1) m.before = all[i - 1]; });
  return all.reverse();
}
/** Dividends are only counted for years that are over */
function perShare(year: number, { results, dividends }: Reported, thisYear: number) {
  const first = Math.min(...dividends.map((d) => Number(d.ex.slice(0, 4))));
  const paid = dividends.filter((d) => d.ex.startsWith(String(year)));
  return {
    eps: results.find((r) => r.year === year)?.now ?? null,
    // before the first one, the app doesn't know whether there were any
    dividends: year < thisYear && year >= first ? sum(paid.map((d) => d.now)) : null,
  };
}
/** Every year since the first dividend, also those without one or without a report */
export function dividendMoments(years: Moment[], reported: Reported, closes: Record<string, number>): Moment[] {
  const thisYear = new Date().getFullYear();
  const known = [...reported.dividends.map((d) => Number(d.ex.slice(0, 4))), ...years.map((m) => m.year as number)].filter((y) => y < thisYear);
  if (!known.length) return [];
  const all: Moment[] = [];
  for (let year = Math.min(...known); year <= (reported.dividends.length > 0 ? thisYear - 1 : Math.max(...known)); year++) {
    const same = years.find((m) => m.year === year);
    const before = all.at(-1) ?? null;
    all.push(same ? { ...same, before } : { year, kind: years[0]?.kind ?? "company", main: {}, typed: [], price: closes[year] ?? null, shares: null, before, ...perShare(year, reported, thisYear) });
  }
  return all.reverse();
}
/** The price of today with the newest numbers */
export function today(years: Moment[], reported: Reported, price: number | null, shares: number | null): Moment {
  // a year of which only one number was typed in is not enough
  const newest = years.find((m) => has(m.main.owners_equity) || has(m.main.owners_profit)) ?? years[0];
  const day = new Date().toISOString().slice(0, 10);
  const paid = reported.dividends.filter((d) => d.ex > yearsBefore(day, 1) && d.ex <= day);
  const last = [...reported.results].sort((a, b) => b.year - a.year)[0];
  return {
    year: "today", kind: newest?.kind ?? "company", main: newest?.main ?? {}, typed: newest?.typed ?? [], before: null, price, shares: newest?.shares ?? shares,
    eps: last?.now ?? null, dividends: reported.dividends.length > 0 ? sum(paid.map((d) => d.now)) : null,
  };
}

/** What was loaded about one company, ready to be shown */
export interface Loaded { years: YearNumbers[]; closes: Record<string, number>; reported: Reported }
export interface Numbers { kind: Kind; years: YearNumbers[]; /** The newest first */ all: Moment[]; now: Moment; dividends: Moment[]; scale: Scale; /** Shares of today */ total: number | null }
/** `added`: years without any number yet, to type in */
export function numbersOf({ marketCap, price }: Instrument, data: Loaded, added: number[] = []): Numbers {
  const { reported, closes } = data;
  const kind = data.years[0]?.kind ?? "company";
  const empty = (year: number): YearNumbers => ({ year, kind, currency: "EUR", published: null, source: null, main: {}, lines: [], typed: [], shares: null });
  const years = [...data.years, ...added.filter((y) => data.years.every((d) => d.year !== y)).map(empty)].sort((a, b) => b.year - a.year);
  const all = moments(years, reported, closes);
  const total = marketCap && price ? marketCap / price : null;
  return { kind, years, all, total, now: today(all, reported, price, total), dividends: dividendMoments(all, reported, closes), scale: scaleFor(data.years, marketCap) };
}

// ---- over several years

const ROWS = [VALUATION, RESULTS, BALANCE, DIVIDENDS].flatMap((groups) => groups.flatMap((g) => g.rows));
export const rowOf = (key: string, kind: Kind) => ROWS.find((r) => r.key === key && (!r.only || r.only.includes(kind)));
export const valueOf = (key: string, m: Moment) => rowOf(key, m.kind)?.of(m) ?? null;

/** The middle one of past years, which one strange year can't move. It needs three years. */
export function usual(all: Moment[], of: Row["of"]): { value: number; years: number } | null {
  const values = all.flatMap((m) => of(m) ?? []).sort((a, b) => a - b);
  if (values.length < 3) return null;
  const middle = values.length >> 1;
  return { value: values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2, years: values.length };
}
/** In percent a year, over up to five years. It needs three, and a profit at both ends. */
export function yearlyGrowth(all: Moment[], of: Row["of"]): { value: number; years: number } | null {
  const end = all[0];
  const start = end && all.findLast((m) => (end.year as number) - (m.year as number) <= 5 && has(of(m)));
  if (!end || !start) return null;
  const [a, b, years] = [of(start)!, of(end), (end.year as number) - (start.year as number)];
  return years < 3 || a <= 0 || !has(b) || b < 0 ? null : { value: ((b / a) ** (1 / years) - 1) * 100, years };
}

// ---- writing them

/** Money of one company is written in the same unit everywhere, so that the columns can be compared */
export interface Scale { of: number; digits: 0 | 1; name: Text }
export const scaleFor = (years: YearNumbers[], marketCap: number | null): Scale =>
  Math.max(marketCap ?? 0, ...years.flatMap((y) => Object.values(y.main).map(Math.abs))) >= 20e6
    ? { of: 1e6, digits: 1, name: "in million €" } : { of: 1e3, digits: 0, name: "in thousand €" };

/** `alone`: not in a table that already says the unit */
export function show(value: number | null, unit: Unit, scale: Scale, alone = false): string {
  if (value === null) return "–";
  if (unit === "times") return formatDigits(value, 2);
  if (unit === "percent") return withPercent(formatDigits(value, 1));
  if (unit === "change") return withPercent(`${value >= 0.05 ? "+" : ""}${formatDigits(value, 1)}`);
  if (unit === "share") return alone ? withEuro(formatPrice(value)).replace("€−", "−€") : formatPrice(value);
  const text = formatDigits(value / scale.of, scale.digits);
  return alone ? t(scale.of === 1e6 ? "€{n} million" : "€{n} thousand", { n: text }).replace("€−", "−€") : text;
}

// ---- whole statements

let names: Record<string, string> | null = null;
/** Slovenian names of the lines, mostly the official ones of the European accounting rules. Loaded only when somebody looks at a statement. */
export const loadLineNames = async () => { names ??= (await import("./lineNames.json")).default; };
export const lineName = (line: StatementLine) => (getLanguage() === "sl" ? names?.[line.name] : undefined) ?? line.label;

export interface StatementRow { key: string; line: StatementLine; values: Map<number, number> }
/** The lines of all years in one list. The newest year gives the order, and older lines stand after the one they followed. */
export function statement(years: YearNumbers[], part: Part): StatementRow[] {
  const rows: StatementRow[] = [];
  for (const { year, lines } of years) {
    let at = 0;
    for (const line of lines.filter((l) => l.part === part)) {
      const found = rows.findIndex((r) => r.key === line.name);
      if (found >= 0) { rows[found].values.set(year, line.value); at = found + 1; }
      else rows.splice(at++, 0, { key: line.name, line, values: new Map([[year, line.value]]) });
    }
  }
  return rows;
}
