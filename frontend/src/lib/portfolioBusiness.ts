// The portfolio as if it were one company: the part of every business that belongs to the user
import type { Instrument } from "./api";
import { dayOf } from "./format";
import { has, Numbers, valueOf } from "./fundamentals";
import { holdingValue, PortfolioData, sharesOn, sum, Track } from "./portfolio";

/** A company with its numbers and dividends, as useCompanyNews loads them */
export interface CompanyData { instrument: Instrument; numbers: Numbers; dividends: { ex: string; pay: string | null; now: number }[] }

export interface Part {
  company: CompanyData; symbol: string; shares: number; value: number;
  /** In euros a year, from the newest results. Null when they are not known. */
  profit: number | null; /** In the last 12 months, for the shares of today */ dividends: number | null;
  /** The user's part of these */
  sales: number | null; equity: number | null; ownersProfit: number | null; netDebt: number | null; ebitda: number | null;
}
export interface Income { symbol: string; /** When the money comes, or the first day without the dividend if that is all that is known */ date: string; isPayment: boolean; shares: number; each: number; amount: number; /** Otherwise it is what was paid a year before */ announced: boolean }
export interface PortfolioBusiness {
  parts: Part[]; /** Owned, but without any numbers */ missing: string[];
  profit: number | null; /** Of today's shares in each year for which every company has a result, the oldest first */ years: { year: number; profit: number }[];
  pe: number | null; pb: number | null; roe: number | null; dividendYield: number | null; debt: number | null; sales: number | null;
  income: Income[];
}

const DAY = 86_400_000;
const later = (day: string, days: number) => new Date(Date.parse(day) + days * DAY).toISOString().slice(0, 10);
const nextYear = (day: string) => later(day, 365);
/** An announced dividend this close to the day of last year's is the same one again */
const SAME_DAYS = 120;

/** What the dividends of the next 12 months should bring, before tax. `owned` tells how many shares there were at the end of a day. */
export function expected(symbol: string, dividends: CompanyData["dividends"], shares: number, owned: (day: string) => number, today: string): Income[] {
  const end = nextYear(today);
  const all: Income[] = [];
  const add = (d: CompanyData["dividends"][number], count: number, move: (day: string) => string, announced: boolean) => {
    const date = move(d.pay ?? d.ex);
    if (count > 0 && date >= today && date <= end) all.push({ symbol, date, isPayment: !!d.pay, shares: count, each: d.now, amount: count * d.now, announced });
  };
  const ahead = dividends.filter((d) => d.ex > today);
  for (const d of dividends) {
    // who owned the shares before the first day without the dividend gets it, also after selling them
    if (d.ex > today) add(d, shares, (day) => day, true);
    else if (d.pay && d.pay >= today) add(d, owned(later(d.ex, -1)), (day) => day, true);
    if (d.ex <= today && d.ex > later(today, -365) && !ahead.some((a) => Math.abs(Date.parse(a.ex) - Date.parse(nextYear(d.ex))) <= SAME_DAYS * DAY)) add(d, shares, nextYear, false);
  }
  return all;
}

const total = (values: (number | null)[]) => { const known = values.filter(has); return known.length > 0 ? sum(known) : null; };
const divide = (a: number | null, b: number | null) => (has(a) && has(b) && b > 0 ? a / b : null);

export function portfolioBusiness(track: Track, data: PortfolioData, ids: number[], companies: CompanyData[]): PortfolioBusiness {
  const today = dayOf(new Date());
  const holdings = track.holdings.filter((h) => h.shares > 0);
  const parts: Part[] = [];
  const missing: string[] = [];
  for (const h of holdings) {
    const company = companies.find((c) => c.instrument.symbol === h.symbol);
    if (!company || (company.numbers.now.eps === null && company.numbers.years.length === 0)) { missing.push(h.symbol); continue; }
    const { now } = company.numbers;
    const part = now.shares ? h.shares / now.shares : null;
    const mine = (v: number | null | undefined) => (has(part) && has(v) ? part * v : null);
    const isCompany = now.kind === "company";
    parts.push({
      company, symbol: h.symbol, shares: h.shares, value: holdingValue(h),
      profit: has(now.eps) ? h.shares * now.eps : null, dividends: has(now.dividends) ? h.shares * now.dividends : null,
      sales: mine(now.main.revenue), equity: mine(now.main.owners_equity), ownersProfit: mine(now.main.owners_profit),
      // the debts of banks and insurers are the money of their customers
      netDebt: isCompany ? mine(valueOf("net_debt", now)) : null, ebitda: isCompany ? mine(valueOf("ebitda", now)) : null,
    });
  }
  /** Only companies for which everything in the calculation is known, so that both sides count the same ones */
  const ratio = (a: (p: Part) => number | null, b: (p: Part) => number | null) => {
    const known = parts.filter((p) => has(a(p)) && has(b(p)));
    return divide(total(known.map(a)), total(known.map(b)));
  };
  const percent = (v: number | null) => (v === null ? null : v * 100);
  const worth = (p: Part) => (p.value > 0 ? p.value : null);

  const earning = parts.filter((p) => has(p.profit));
  const epsOf = (p: Part, year: number) => p.company.numbers.all.find((m) => m.year === year)?.eps ?? null;
  const known = [...new Set(earning.flatMap((p) => p.company.numbers.all.map((m) => m.year as number)))].sort((a, b) => b - a);
  const years: PortfolioBusiness["years"] = [];
  for (const year of known) {
    const each = earning.map((p) => { const eps = epsOf(p, year); return eps === null ? null : eps * p.shares; });
    if (each.every(has)) years.unshift({ year, profit: sum(each.filter(has)) });
    else if (years.length > 0) break;
  }

  const income = holdings.flatMap((h) => {
    const company = companies.find((c) => c.instrument.symbol === h.symbol);
    return company ? expected(h.symbol, company.dividends, h.shares, (day) => sum(ids.map((id) => sharesOn(data, id, h.symbol, day))), today) : [];
  });
  // sold since the first day without the dividend, and still to be paid
  for (const h of track.holdings.filter((x) => x.shares === 0)) {
    const company = companies.find((c) => c.instrument.symbol === h.symbol);
    if (company) income.push(...expected(h.symbol, company.dividends, 0, (day) => sum(ids.map((id) => sharesOn(data, id, h.symbol, day))), today));
  }

  return {
    parts: parts.sort((a, b) => b.value - a.value), missing, years,
    profit: total(parts.map((p) => p.profit)), sales: total(parts.map((p) => p.sales)),
    pe: ratio(worth, (p) => p.profit), pb: ratio(worth, (p) => p.equity), roe: percent(ratio((p) => p.ownersProfit, (p) => p.equity)),
    dividendYield: percent(ratio((p) => p.dividends, worth)), debt: ratio((p) => p.netDebt, (p) => p.ebitda),
    income: income.sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount),
  };
}
