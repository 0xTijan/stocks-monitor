import type { Backtest, Item } from "@/types/types";
import { CompanyOwners, Instrument, loadAllReported, loadFundamentals, loadLastDay, loadMarket, loadOwners, loadReported, loadTradingDays, toInstrument } from "./api";
import { aYear, gainsOf, growth, years } from "./backtest";
import { check, evaluate } from "./evaluator";
import { type Moment, type Numbers, numbersOf, rowOf, type Unit as RowUnit, usual, valueOf } from "./fundamentals";
import { getLanguage, simple, type Text } from "./language";
import { getMetalUnit, isMetal } from "./metals";
import { type CompanyData, type PortfolioBusiness, portfolioBusiness } from "./portfolioBusiness";
import { dayGain, holdingValue, indexReturns, periodStart, type PortfolioData, positions, returns, risk, sum, track, yearlyReturn } from "./portfolio";
import type { NewsItem } from "./news";
import { REPORT_WORDS } from "./reportWords";
import { KINDS as OWNER_KINDS, restOf, whoDecides } from "./owners";
import { LEAST, remarks, score, total } from "./score";
import { hasChart, readable, usesPortfolio } from "./script";

// What the AI can look up. It asks with a line such as "company KRKG", and everything is loaded and calculated here.
// Each fact is written twice: in English for the model, and as a table in the language of the page for the user.

/** "price" has no sign of the euro, because an index has none. "percent" has a + or −, "part" doesn't. */
type Unit = "money" | "gain" | "price" | "percent" | "part" | "number" | "big";
/** A name or an ISO date, a text to be translated, or a number */
export type Cell = string | null | { text: Text; values?: Record<string, string | number> } | { n: number; as: Unit };
export interface Facts { title: Cell; head?: Cell[]; rows: Cell[][]; note?: Cell; /** A script whose results these are */ code?: string }
/** One question of the model, and what was found */
export interface Looked { ask: string; facts: Facts[]; /** Why nothing was found, in English */ problem?: string }

export interface Sources {
  instruments: Instrument[];
  portfolio: PortfolioData | null;
  /** Set in the fundamentals focus, where the portfolio page shows what they earn */
  companies?: CompanyData[] | null;
  /** The user hides amounts on the portfolio page, so they stay hidden here too */
  hideMoney: boolean;
  /** The portfolio that the user looks at, or null for all together */
  shown: number | null;
  /** From the scripts that the user follows */
  news: NewsItem[];
  /** What the page shows now */
  results: { items: Item[] | null; test: Backtest | null };
}

const MOST_ROWS = 20;
const text = (x: Text, values?: Record<string, string | number>): Cell => ({ text: x, ...(values && { values }) });
const num = (n: number | null | undefined, as: Unit): Cell => (n === null || n === undefined || !Number.isFinite(n) ? null : { n, as });
const change = (from: number | undefined, to: number | undefined) => (from && to !== undefined ? (to / from - 1) * 100 : null);

// ---- finding what is meant

export function findOne(name: string, instruments: Instrument[]): Instrument | undefined {
  const wanted = simple(name.trim());
  if (!wanted) return undefined;
  return instruments.find((i) => i.symbol.toLowerCase() === wanted)
    ?? instruments.find((i) => simple(i.name) === wanted)
    ?? (wanted.length > 2 ? instruments.find((i) => simple(i.name).startsWith(wanted)) ?? instruments.find((i) => simple(i.name).includes(wanted)) : undefined);
}

/** Symbols or names, with commas or spaces between them */
function findAll(words: string, instruments: Instrument[]): Instrument[] {
  const found = words.split(/[,;&]|\s(?:and|in|vs)\s/i).filter((w) => w.trim()).flatMap((part) => {
    const one = findOne(part, instruments);
    if (one) return [one];
    return part.trim().split(/\s+/).map((word) => {
      const i = findOne(word, instruments);
      if (!i) throw new Error(`There is nothing with the name ${word} in the app. Use a symbol from the lists.`);
      return i;
    });
  });
  if (found.length === 0) throw new Error("The symbol is missing.");
  return [...new Set(found)].slice(0, 8);
}

// ---- the lookups

const valuesOf = (item: Item) => Object.fromEntries([...item.extra_data].map(([k, v]) => [k, "Number" in v ? v.Number : v.Text]));
const symbolOf = ({ item }: Item) => ("Stock" in item ? item.Stock.symbol : "Index" in item ? item.Index.symbol : item.Derived.id);

const UNITS: Record<RowUnit, Unit> = { money: "big", share: "money", percent: "part", change: "percent", times: "number" };
/** The business of a company: its years, what it costs, its score and what stands out */
export function business(i: Instrument, numbers: Numbers): Facts[] {
  const { all, now, kind, dividends } = numbers;
  if (all.length === 0) return [];
  const row = (key: string, moments: Moment[]): Cell[][] => {
    const found = rowOf(key, kind);
    const values = found ? moments.map((m) => num(found.of(m), UNITS[found.unit])) : [];
    return values.some((v) => v !== null) ? [[text(found!.label), ...values]] : [];
  };
  const years = all.slice(0, 5);
  const parts = score(numbers);
  const { points, known } = total(parts);
  return [
    {
      title: text("Yearly numbers of {name}", { name: i.symbol }), head: [text("Year"), ...years.map((m) => String(m.year))],
      rows: ["revenue", "revenue_growth", "ebitda", "owners_profit", "profit_growth", "free_cash", "net_margin", "roe", "assets", "owners_equity", "equity_ratio", "debt", "net_debt", "net_debt_ebitda"].flatMap((key) => row(key, years)),
    },
    {
      title: text("What {name} costs", { name: i.symbol }), head: [null, text("Today"), text("Usual in past years")],
      rows: ["pe", "pb", "ev_ebitda", "fcf_yield", "dividend_yield", "payout"].flatMap((key) => {
        const unit = rowOf(key, kind) && UNITS[rowOf(key, kind)!.unit];
        const past = usual(key === "dividend_yield" || key === "payout" ? dividends : all, (m) => valueOf(key, m))?.value;
        return unit && valueOf(key, now) !== null ? [[...row(key, [now])[0], num(past, unit)]] : [];
      }),
    },
    ...(known > 0 ? [{
      title: text("Score of {name}: {n} of {all} points", { name: i.symbol, n: points, all: known }),
      rows: parts.filter((p) => p.known >= LEAST).map((p): Cell[] => [text(p.label), text("{n} of {all}", { n: p.points, all: p.known })]),
      note: text("A point for every rule that is met. It is no advice."),
    }] : []),
    ...(remarks(numbers).length > 0 ? [{ title: text("What stands out"), rows: remarks(numbers).map((r): Cell[] => [r.text]) }] : []),
  ];
}

/** Who owns a company */
function ownersOf(i: Instrument, data: CompanyOwners): Facts {
  const rest = restOf(data);
  return {
    title: text("Owners of {name} on {date}", { name: i.symbol, date: data.date }), head: [text("Owner"), text("Kind"), text("Part of all shares")],
    rows: [...data.owners.map((o): Cell[] => [o.name, text(OWNER_KINDS[o.kind].one), num(o.share, "part")]), ...(rest > 0 ? [[text("Everyone else"), null, num(rest, "part")]] : [])],
    note: text(...whoDecides(data)),
  };
}

/** What the window of a company knows about it, in the form of a lookup */
export function lookAtCompany(i: Instrument, numbers: Numbers, owners: CompanyOwners | null = null): Looked {
  const rows: Cell[][] = [[text("Price"), num(i.price, "money")], [text("the day’s change"), num(i.change, "percent")], [text("Market value"), num(valueOf("market_value", numbers.now), "big")], [text("Sector"), i.sector ?? null]];
  return { ask: `company ${i.symbol}`, facts: [{ title: `${i.name} (${i.symbol})`, rows: rows.filter((r) => r[1] !== null) }, ...business(i, numbers), ...(owners ? [ownersOf(i, owners)] : [])] };
}

async function company(i: Instrument): Promise<Facts[]> {
  const isStock = i.kind === "stock";
  const script = (conditions: string) => evaluate(`FILTER(items=[${i.symbol}], conditions=[${conditions}])`).then((r) => r.matching_items?.[0]);
  const ranked = (property: string) => evaluate(`SORT(items=[stocks], property=${property}, dir=asc)`)
    .then((r) => (r.matching_items ?? []).flatMap((x) => { const v = Object.values(valuesOf(x))[0]; return typeof v === "number" ? [v] : []; }));
  const [market, reported, fundamentals, owners, item, pes, yields, date] = await Promise.all([
    loadMarket(), isStock ? loadReported(i.isin) : null, isStock ? loadFundamentals(i.isin).catch(() => null) : null,
    isStock ? loadOwners(i.isin, getLanguage()).catch(() => null) : null,
    script(`RSI(14) >= 0 OR MA(50) > 0 OR MA(200) > 0${isStock ? " OR pe > 0 OR dividend_yield >= 0" : ""}`).catch(() => undefined),
    isStock ? ranked("pe") : [], isStock ? ranked("dividend_yield") : [],
    evaluate(`CHART(items=[${i.symbol}], from=3m)`).then((r) => r.charts?.find((c) => c.chart_type === "Price")?.data.at(-1)?.date ?? null).catch(() => null),
  ]);
  const s = market.find((x) => x.symbol === i.symbol);
  const v = (item ? valuesOf(item) : {}) as Record<string, number | undefined>;
  const middle = (all: number[]) => num(all.sort((a, b) => a - b)[Math.floor(all.length / 2)], "number");
  const unit = i.kind === "index" ? "price" : "money";
  const rows: Cell[][] = [
    [text("Price"), num(i.price, unit)],
    ...(isMetal(i.symbol) ? [[text("Unit"), getMetalUnit()]] : []),
    [text("Date of the price"), date],
    [text("the day’s change"), num(i.change, "percent")],
    ...(s ? [
      [text("change in a week"), num(s.periods.week, "percent")], [text("change in a month"), num(s.periods.month, "percent")],
      [text("change in 3 months"), num(s.periods.quarter, "percent")], [text("change this year"), num(s.periods.ytd, "percent")],
      [text("change in a year"), num(s.periods.year, "percent")],
      [text("Highest close of a year"), num(s.high, unit)], [text("Lowest close of a year"), num(s.low, unit)],
      [text("distance from the all-time high"), num((s.last / s.peak - 1) * 100, "percent")],
    ] : []),
    [text("RSI"), num(v.RSI_14, "number")],
    [text("Price against its 50-day average"), num(change(v.MA_50, i.price ?? undefined), "percent")],
    [text("Price against its 200-day average"), num(change(v.MA_200, i.price ?? undefined), "percent")],
    ...(isStock ? [
      [text("P/E"), num(v.pe, "number")], [text("P/E in the middle of all companies"), middle(pes)],
      [text("Dividend yield"), num(v.dividend_yield, "part")], [text("Dividend yield in the middle of all companies"), num((middle(yields) as { n: number } | null)?.n, "part")],
      [text("Market cap"), num(i.marketCap, "big")], [text("Sector"), i.sector ?? null],
    ] : []),
  ];
  const facts: Facts[] = [{ title: `${i.name} (${i.symbol})`, rows: rows.filter((r) => r[1] !== null), ...(i.description && { note: i.description.slice(0, 400) }) }];
  if (reported && fundamentals) facts.push(...business(i, numbersOf(i, { ...fundamentals, reported })));
  if (owners) facts.push(ownersOf(i, owners));
  if (reported?.dividends.length) facts.push({
    title: text("Dividends of {name}, for one share", { name: i.symbol }), head: [text("First day without it"), text("Paid on"), text("In euros")],
    rows: reported.dividends.slice(0, 6).map((d) => [d.ex, d.pay, num(d.now, "money")]),
  });
  if (reported?.results.length) facts.push({
    title: text("Earnings per share of {name}", { name: i.symbol }), head: [text("Year"), text("In euros"), text("Published")],
    rows: reported.results.slice(0, 6).map((r) => [String(r.year), num(r.now, "money"), r.published]),
  });
  return facts;
}

/** What happened to one or more prices in some time */
async function prices(items: Instrument[], from: string | undefined, to: string | undefined): Promise<Facts[]> {
  const one = from !== undefined && from === to; // the price on a day, or on the last trading day before it
  const back = (days: number) => new Date(Date.parse(from!) - days * 86_400_000).toISOString().slice(0, 10);
  // a comparison from a holiday on starts with the last price before it
  const isDate = from !== undefined && /^\d{4}-\d\d-\d\d$/.test(from);
  const { charts = [] } = await evaluate(`CHART(items=[${items.map((i) => i.symbol).join(", ")}]${from ? `, from=${isDate ? back(15) : from}` : ""}${to ? `, to=${to}` : ""})`);
  let series = items.flatMap((i) => {
    const data = charts.find((c) => c.item === i.symbol && c.chart_type === "Price")?.data.map((d) => ({ date: d.date, close: d.value[0], high: d.value[2], low: d.value[3] })) ?? [];
    return data.length > 0 ? [{ i, data: isDate ? data.slice(Math.max(0, data.findLastIndex((d) => d.date <= from!))) : data }] : [];
  });
  if (series.length === 0) throw new Error("There are no prices for that time.");
  if (one) return [{ title: text("Price at the end of the day"), head: [text("Symbol"), text("Date"), text("Price")], rows: series.map(({ i, data }) => [i.symbol, data.at(-1)!.date, num(data.at(-1)!.close, i.kind === "index" ? "price" : "money")]) }];

  const newest = series.map((s) => s.data.at(-1)!.date).sort().at(-1)!;
  if (isDate && from! > newest) throw new Error(`There are no prices from ${from} on yet. The last trading day was ${newest}, so "this year" is ${newest.slice(0, 4)}.`);

  // all of them from the same day, or the comparison would not be fair
  const start = series.map((s) => s.data[0].date).sort().at(-1)!;
  const late = series.find((s) => s.data[0].date === start)!;
  const moved = series.length > 1 && series.some((s) => Date.parse(start) - Date.parse(s.data[0].date) > 15 * 86_400_000);
  series = series.map((s) => ({ ...s, data: s.data.slice(Math.max(0, s.data.findLastIndex((d) => d.date <= start))) }));
  const dividends = await Promise.all(series.map(({ i, data }) => i.kind !== "stock" ? null
    : loadReported(i.isin).then((r) => sum(r.dividends.filter((d) => d.ex > data[0].date && d.ex <= data.at(-1)!.date).map((d) => d.now)))));
  const facts: Facts[] = series.map(({ i, data }, n) => {
    const unit = i.kind === "index" ? "price" : "money";
    const [first, last] = [data[0], data.at(-1)!];
    const high = data.reduce((a, b) => (b.high > a.high ? b : a));
    const low = data.reduce((a, b) => (b.low < a.low ? b : a));
    const percent = data.map((d) => (d.close / first.close - 1) * 100);
    const { fall, volatility } = risk(data.map((d) => d.date), percent);
    const time = years([first.date, last.date]);
    return {
      title: text("{name} from {from} to {to}", { name: `${i.name} (${i.symbol})`, from: first.date, to: last.date }),
      rows: [
        [text("Price at the start"), num(first.close, unit)], [text("Price at the end"), num(last.close, unit)], [text("Change"), num(percent.at(-1), "percent")],
        ...(dividends[n] ? [[text("Dividends in this time, for one share"), num(dividends[n], "money")], [text("Change with the dividends"), num(((last.close + dividends[n]!) / first.close - 1) * 100, "percent")]] : []),
        [text("Change in a year, on average"), num(aYear(percent.at(-1)!, time), "percent")],
        [text("Highest price"), num(high.high, unit), high.date], [text("Lowest price"), num(low.low, unit), low.date],
        [text("Biggest fall"), num(fall.percent, "percent"), ...(fall.percent < 0 ? [text("From the high on {from} to {to}", { from: fall.from, to: fall.to })] : [])],
        [text("Ups and downs in a year"), num(volatility, "part")],
      ].filter((r) => r[1] !== null),
    };
  });
  const all = [...new Set(series.flatMap((s) => s.data.map((d) => d.date.slice(0, 4))))].sort().reverse().slice(0, 12);
  if (all.length > 1) facts.push({
    title: text("Change in each year"), head: [text("Year"), ...series.map((s) => s.i.symbol)],
    rows: all.map((year) => [year, ...series.map(({ data }) => {
      const inYear = data.filter((d) => d.date.startsWith(year));
      const base = data.findLast((d) => d.date < `${year}-01-01`) ?? inYear[0];
      return inYear.length === 0 || base === inYear.at(-1) ? null : num(change(base.close, inYear.at(-1)!.close), "percent");
    })]).filter((r) => r.slice(1).some((c) => c !== null)),
  });
  const without = items.filter((i) => !series.some((s) => s.i === i));
  if (without.length > 0) facts.push({ title: text("No prices in this time: {names}", { names: without.map((i) => i.symbol).join(", ") }), rows: [] });
  if (moved) facts[0].note = text("All start on {date}, because there are no earlier prices of {name}.", { date: start, name: late.i.symbol });
  return facts;
}

async function market(instruments: Instrument[]): Promise<Facts[]> {
  const [all, { days }] = await Promise.all([loadMarket(), loadTradingDays()]);
  const stats = new Map(all.map((s) => [s.symbol, s]));
  const head = [text("Symbol"), text("Name"), text("Price"), text("Day"), text("1 week"), text("1 month"), text("This year"), text("1 year")];
  const row = (i: Instrument): Cell[] => {
    const p = stats.get(i.symbol)?.periods;
    return [i.symbol, i.name, num(i.price, i.kind === "index" ? "price" : "money"), ...[i.change, p?.week, p?.month, p?.ytd, p?.year].map((v) => num(v, "percent"))];
  };
  const stocks = instruments.filter((i) => i.kind === "stock" && i.change !== null).sort((a, b) => b.change! - a.change!);
  const [up, down] = [stocks.filter((i) => i.change! > 0), stocks.filter((i) => i.change! < 0)];
  return [
    { title: text("Indexes and metals"), head, rows: instruments.filter((i) => i.kind !== "stock").map(row) },
    { title: text("Companies of the last trading day"), rows: [[text("Date"), days[0] ?? null], [text("Went up"), num(up.length, "number")], [text("Went down"), num(down.length, "number")], [text("Didn’t change"), num(stocks.length - up.length - down.length, "number")]] },
    { title: text("Best of the day"), head, rows: up.slice(0, 5).map(row) },
    { title: text("Worst of the day"), head, rows: down.slice(-5).reverse().map(row) },
  ].filter((f) => f.rows.length > 0);
}

const SEVERAL_TIMES = 3;
/** What happened on the exchanges on the last trading day, for the recap on the main page */
async function marketDay(instruments: Instrument[]): Promise<Facts[]> {
  const [day, all, reported] = await Promise.all([loadLastDay(), loadMarket(), loadAllReported().catch(() => ({} as Awaited<ReturnType<typeof loadAllReported>>))]);
  if (!day || day.stocks.length === 0) throw new Error("There are no prices yet.");
  const stats = new Map(all.map((s) => [s.symbol, s]));
  const byName = new Map(instruments.map((i) => [i.symbol, i]));
  const name = (symbol: string) => byName.get(symbol)?.name ?? symbol;
  const traded = day.stocks.filter((s) => s.change !== null).map((s) => ({ ...s, change: s.change! })).sort((a, b) => b.change - a.change);
  const [up, down] = [traded.filter((s) => s.change > 0), traded.filter((s) => s.change < 0)];
  const long = (symbol: string): Cell[] => { const p = stats.get(symbol)?.periods; return [num(p?.week, "percent"), num(p?.ytd, "percent")]; };
  const head = [text("Name"), text("Day"), text("1 week"), text("This year")];
  const row = (s: { symbol: string; change: number | null }): Cell[] => [byName.get(s.symbol)?.kind === "index" ? s.symbol : name(s.symbol), num(s.change, "percent"), ...long(s.symbol)];
  const busiest = [...day.stocks].filter((s) => s.turnover).sort((a, b) => b.turnover! - a.turnover!).slice(0, 3);
  const unusual = day.stocks.filter((s) => s.turnover && s.usual && s.turnover > 20_000 && s.turnover > SEVERAL_TIMES * s.usual && !busiest.includes(s))
    .sort((a, b) => b.turnover! / b.usual! - a.turnover! / a.usual!).slice(0, 2);
  const soon = new Date(Date.parse(day.date) + 7 * 86_400_000).toISOString().slice(0, 10);
  const stocks = instruments.filter((i) => i.kind === "stock");
  const other: Cell[] = [
    ...day.stocks.flatMap(({ symbol }) => { const s = stats.get(symbol); return !s || s.high <= s.low ? [] : s.last >= s.high ? [text("{name} closed at its highest price of a year.", { name: name(symbol) })] : s.last <= s.low ? [text("{name} closed at its lowest price of a year.", { name: name(symbol) })] : []; }).slice(0, 6),
    ...stocks.flatMap((i) => (reported[i.isin]?.dividends ?? []).filter(([ex]) => ex >= day.date && ex <= soon).map(([date, amount]) => text("{name}: from {date} on, buyers no longer get the dividend of {amount} EUR for one share.", { name: i.name, date, amount }))).slice(0, 5),
    ...stocks.flatMap((i) => (reported[i.isin]?.results ?? []).filter(([date]) => date === day.date).map(([, amount]) => text("{name} published its yearly results: {amount} EUR of earnings for one share.", { name: i.name, amount }))).slice(0, 5),
  ];
  return [
    { title: text("The trading day {date}", { date: day.date }), head, rows: [
      ...day.indexes.filter((i) => ["SBITOP", "CBX"].includes(i.symbol)).map(row), ...instruments.filter((i) => i.kind === "metal").map(row),
    ] },
    { title: text("Companies that were traded"), rows: [[text("Went up"), num(up.length, "number")], [text("Went down"), num(down.length, "number")], [text("Didn’t change"), num(traded.length - up.length - down.length, "number")],
      [text("Traded together"), num(sum(day.stocks.map((s) => s.turnover ?? 0)), "big")]] },
    { title: text("Best of the day"), head, rows: up.slice(0, 4).map(row) },
    { title: text("Worst of the day"), head, rows: down.slice(-4).reverse().map(row) },
    { title: text("Most traded"), head: [text("Name"), text("Turnover"), text("Day")], rows: busiest.map((s) => [name(s.symbol), num(s.turnover, "big"), num(s.change, "percent")]) },
    { title: text("Traded much more than usual"), head: [text("Name"), text("Turnover"), text("Times the usual")], rows: unusual.map((s) => [name(s.symbol), num(s.turnover, "big"), num(Math.round((s.turnover! / s.usual!) * 10) / 10, "number")]) },
    { title: text("What else"), rows: other.map((c) => [c]) },
  ].filter((f) => f.rows.length > 0);
}
export async function lookAtMarket(instruments: Instrument[]): Promise<Looked> {
  const ask = "market day";
  try { return { ask, facts: await marketDay(instruments) }; } catch (e) { return { ask, facts: [], problem: e instanceof Error ? e.message : String(e) }; }
}

/** The business part of the portfolio page */
function owned(b: PortfolioBusiness, hideMoney: boolean, names: Map<string, string>): Facts[] {
  const known = b.parts.filter((p) => p.profit !== null);
  const facts: Facts[] = [{
    title: text("Your companies as one"),
    rows: [
      ...(hideMoney ? [] : [[text("Your share of the yearly profit"), num(b.profit, "money")], [text("Your part of the sales"), num(b.sales, "money")]]),
      [text("P/E"), num(b.pe, "number")], [text("P/B"), num(b.pb, "number")], [text("Dividend yield"), num(b.dividendYield, "part")],
      [text("Return on equity (ROE)"), num(b.roe, "part")], [text("Net debt / EBITDA"), num(b.debt, "number")],
    ].filter((r) => r[1] !== null),
  }];
  if (known.length > 0 && !hideMoney) facts.push({
    title: text("Your share of the yearly profit"), head: [text("Symbol"), text("Name"), text("Your profit")],
    rows: known.slice(0, 30).map((p) => [p.symbol, names.get(p.symbol) ?? null, num(p.profit, "money")]),
  });
  if (b.income.length > 0 && !hideMoney) facts.push({
    title: text("Expected dividends"), head: [text("Symbol"), text("Name"), text("Date"), text("Amount"), null],
    rows: [...b.income.slice(0, 30).map((i) => [i.symbol, names.get(i.symbol) ?? null, i.date, num(i.amount, "money"), text(i.announced ? "announced" : "estimate")]), [text("Together"), null, null, num(sum(b.income.map((i) => i.amount)), "money"), null]],
    note: text("In the next 12 months, before tax and fees"),
  });
  return facts;
}

/** The chosen portfolio, or all together */
const chosen = ({ portfolio: data, shown }: Sources) => data?.portfolios.find((p) => p.id === shown);
const idsOf = (sources: Sources) => { const one = chosen(sources); return one ? [one.id] : sources.portfolio?.portfolios.map((p) => p.id) ?? []; };

function portfolio(sources: Sources): Facts[] {
  const { portfolio: data, hideMoney, instruments } = sources;
  const all = data && track(data, idsOf(sources));
  if (!data || !all) throw new Error("The user has no entries in the portfolio yet.");
  const last = all.values.length - 1;
  const names = new Map([...data.companies, ...instruments].map((c) => [c.symbol, c.name]));
  const own = new Map(positions(all).map((p) => [p.symbol, p]));
  const held = all.holdings.filter((h) => h.shares > 0).sort((a, b) => holdingValue(b) - holdingValue(a));
  const sold = all.holdings.filter((h) => h.shares === 0);
  const total = all.values[last];
  const day = dayGain(all.values, all.flows, all.last);
  const own100 = returns(all, -1);
  const { fall, volatility } = risk(all.dates, own100);
  const index = Object.keys(data.indexes)[0] as string | undefined;
  const since = (period: "YTD" | "1Y" | "All"): Cell[] => {
    const start = periodStart(all, period);
    return [num(returns(all, start).at(-1), "percent"), num(index ? indexReturns(data.indexes[index], all.dates, start)?.at(-1) : null, "percent")];
  };
  const money = (rows: Cell[][]) => (hideMoney ? [] : rows);
  const facts: Facts[] = [{
    title: data.portfolios.length > 1 && chosen(sources) ? text("Portfolio {name}, on {date}", { name: chosen(sources)!.name, date: all.dates[last] }) : text("All portfolios, on {date}", { date: all.dates[last] }),
    rows: [
      ...money([
        [text("Value"), num(total, "money")], [text("Money you put in"), num(sum(all.flows), "money")], [text("Gain with dividends and sold shares"), num(total - sum(all.flows), "gain")],
        ...(all.tracksCash ? [[text("Cash"), num(all.cash, "money")]] : []),
        [text("Gain on sold shares"), num(sum(all.holdings.map((h) => h.realized)), "gain")], [text("Dividends"), num(sum(all.holdings.map((h) => h.dividends)), "money")],
        [text("Gain of the last trading day"), num(day, "gain")],
      ]),
      [text("Yearly return on the money"), num(yearlyReturn(all, -1), "percent")],
      [text("Biggest fall"), num(fall.percent, "percent"), ...(fall.percent < 0 ? [text("From the high on {from} to {to}", { from: fall.from, to: fall.to })] : [])],
      [text("Ups and downs in a year"), num(volatility, "part")],
    ].filter((r) => r[1] !== null),
    ...(hideMoney && { note: text("Amounts are hidden in the portfolio, so the AI doesn’t get them.") }),
  }, {
    title: text("Return, without the effect of deposits"), head: [null, text("You"), index ?? null],
    rows: [[text("This year"), ...since("YTD")], [text("1 year"), ...since("1Y")], [text("Since the start"), ...since("All")]],
  }, {
    title: text("What you own"),
    head: [text("Symbol"), text("Name"), text("Part of the portfolio in %"), text("Gain in %"), text("Days held"), ...(hideMoney ? [] : [text("Shares"), text("Average price"), text("Price"), text("Value"), text("Dividends")])],
    rows: held.slice(0, 30).map((h) => {
      const p = own.get(h.symbol);
      return [h.symbol, names.get(h.symbol) ?? null, num(p?.share, "part"), num(p?.gain, "percent"), num(p?.days_held, "number"),
        ...(hideMoney ? [] : [num(h.shares, "number"), num(h.cost / h.shares, "money"), num(h.price, "money"), num(holdingValue(h), "money"), num(h.dividends, "money")])];
    }),
  }];
  if (sources.companies) facts.push(...owned(portfolioBusiness(all, data, idsOf(sources), sources.companies), hideMoney, names));
  if (sold.length > 0 && !hideMoney) facts.push({
    title: text("Sold completely"), head: [text("Symbol"), text("Name"), text("Gain on sold shares"), text("Dividends")],
    rows: sold.slice(0, 15).map((h) => [h.symbol, names.get(h.symbol) ?? null, num(h.realized, "gain"), num(h.dividends, "money")]),
  });
  return facts;
}

const COUNTRY: Record<string, Text> = { XLJU: "Slovenia", XZAG: "Croatia" };
/** What could go wrong with the portfolio, by fixed rules. The model only puts it in words. */
async function risks(sources: Sources): Promise<Facts[]> {
  const { portfolio: data } = sources;
  const all = data && track(data, idsOf(sources));
  const own = all ? positions(all).sort((a, b) => (b.share ?? 0) - (a.share ?? 0)) : [];
  if (!data || !all || own.length === 0) throw new Error("The user owns nothing in the portfolio now.");
  const company = new Map(data.companies.map((c) => [c.symbol, c]));
  const names = new Map([...data.companies, ...sources.instruments].map((c) => [c.symbol, c.name]));
  const shown = own.filter((p) => sources.instruments.some((i) => i.symbol === p.symbol));
  const stocks = shown.filter((p) => !isMetal(p.symbol)).map((p) => p.symbol);
  const [{ charts = [] }, traded] = await Promise.all([
    shown.length ? evaluate(`CHART(items=[${shown.map((p) => p.symbol).join(", ")}], from=1y)`) : { charts: [] },
    stocks.length ? evaluate(`traded = AVG(volume, 60)\nFILTER(items=[${stocks.join(", ")}], conditions=[traded >= 0])`).then((r) => new Map((r.matching_items ?? []).map((x) => [symbolOf(x), Number(valuesOf(x).traded)]))) : new Map<string, number>(),
  ]);
  const rows = own.map((p) => {
    const closes = charts.find((c) => c.item === p.symbol && c.chart_type === "Price")?.data.map((d) => ({ date: d.date, close: d.value[0] })) ?? [];
    const volume = traded.get(p.symbol);
    return {
      ...p, name: names.get(p.symbol) ?? p.symbol, sector: company.get(p.symbol)?.sector ?? null, mic: company.get(p.symbol)?.mic ?? "",
      // a fifth of the usual trading can be sold without moving the price much
      days: volume ? p.owned / (volume * 0.2) : null,
      swings: closes.length > 60 ? risk(closes.map((d) => d.date), closes.map((d) => (d.close / closes[0].close - 1) * 100)).volatility : null,
      high: closes.length > 0 ? (closes.at(-1)!.close / Math.max(...closes.map((d) => d.close)) - 1) * 100 : null,
    };
  });
  const group = (key: (r: (typeof rows)[number]) => string | null) => {
    const sums = new Map<string, number>();
    for (const r of rows) { const k = key(r); if (k && !isMetal(r.symbol)) sums.set(k, (sums.get(k) ?? 0) + (r.share ?? 0)); }
    return [...sums].sort((a, b) => b[1] - a[1]);
  };
  const [sectors, countries] = [group((r) => r.sector), group((r) => COUNTRY[r.mic] ?? null)];
  const total = all.values.at(-1)! - Math.min(0, all.cash);
  const cash = total > 0 && all.tracksCash ? (all.cash / total) * 100 : null;
  const index = Object.keys(data.indexes)[0] as string | undefined;
  const start = periodStart(all, "1Y");
  const dates = all.dates.slice(start + 1);
  const mine = risk(dates, returns(all, start));
  const theirs = index ? indexReturns(data.indexes[index], all.dates, start) : null;
  const other = theirs && risk(dates, theirs);
  const three = sum(rows.slice(0, 3).map((r) => r.share ?? 0));

  const found: Cell[] = [
    ...rows.filter((r) => (r.share ?? 0) > 25).map((r) => text("{name} alone is {part}% of the portfolio. If it falls by half, the portfolio loses {loss}%.", { name: r.name, part: r.share!, loss: r.share! / 2 })),
    ...(rows.length > 3 && three > 60 ? [text("The three largest are {part}% together.", { part: three })] : []),
    ...(rows.length < 8 ? [text("There are only {n} different investments, so each one matters a lot.", { n: rows.length })] : []),
    ...(sectors[0]?.[1] > 40 ? [text("{part}% is in one sector: {name}.", { part: sectors[0][1], name: sectors[0][0] })] : []),
    ...(countries[0]?.[1] > 80 ? [text("{part}% is in companies of one country. What is bad for it hits them all.", { part: countries[0][1] })] : []),
    ...rows.filter((r) => (r.days ?? 0) > 5).map((r) => text("{name} is traded so little that selling all of it would take about {n} days without pressing the price.", { name: r.name, n: Math.ceil(r.days!) })),
    ...rows.filter((r) => (r.high ?? 0) < -20).map((r) => text("{name} is {part}% below its highest close of a year.", { name: r.name, part: -r.high! })),
    ...(mine.volatility && other?.volatility && mine.volatility > other.volatility * 1.2 ? [text("In the last year the portfolio swung more than the index: {own}% against {index}%.", { own: mine.volatility, index: other.volatility })] : []),
    ...(cash !== null && cash < -0.5 ? [text("The cash is below zero. A deposit is probably missing.")] : []),
    ...(cash !== null && cash > 25 ? [text("{part}% is cash, which takes no part when prices rise.", { part: cash })] : []),
  ];
  return [{
    title: text("What stands out"), rows: found.length > 0 ? found.map((f) => [f]) : [[text("Nothing stands out by these rules. That doesn’t mean that there is no risk.")]],
    note: text("The rules: one investment over 25%, three over 60%, fewer than 8, a sector over 40%, a country over 80%, more than 5 days to sell, 20% below the high, swings a fifth larger than those of the index."),
  }, {
    title: text("Every investment"), head: [text("Symbol"), text("Name"), text("Part of the portfolio in %"), text("Ups and downs in a year"), text("Distance from the year’s high"), text("Days to sell")],
    rows: rows.slice(0, 20).map((r) => [r.symbol, r.name, num(r.share, "part"), num(r.swings, "part"), num(r.high, "percent"), num(r.days === null ? null : Math.ceil(r.days), "number")]),
  }, {
    title: text("The last year"), head: [null, text("You"), index ?? null],
    rows: [[text("Biggest fall"), num(mine.fall.percent, "percent"), num(other?.fall.percent, "percent")], [text("Ups and downs in a year"), num(mine.volatility, "part"), num(other?.volatility, "part")]],
  }];
}

/** What happened to the portfolio on the last trading day. Without amounts, so that the summary can stay when they are hidden. */
async function today(sources: Sources): Promise<Facts[]> {
  const { portfolio: data, instruments, news } = sources;
  const all = data && track(data, idsOf(sources));
  if (!data || !all || all.last < 1) throw new Error("The user has no portfolio with at least two trading days yet.");
  const day = all.dates[all.last];
  const later = (days: number) => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);
  const index = Object.keys(data.indexes)[0] as string | undefined;
  const row = (name: Text, start: number): Cell[] => [text(name), num(returns(all, start)[all.last - start - 1], "percent"), num(index ? indexReturns(data.indexes[index], all.dates, start)?.[all.last - start - 1] : null, "percent")];
  const before = all.values[all.last - 1];
  const names = new Map([...data.companies, ...instruments].map((c) => [c.symbol, c.name]));
  const listed = new Map(instruments.map((i) => [i.symbol, i]));
  const moved = all.holdings.map((h) => {
    const [old, gain] = [h.values[all.last - 1], h.values[all.last] - h.values[all.last - 1] - h.flows[all.last]];
    return { symbol: h.symbol, change: old > 0 && h.flows[all.last] === 0 ? (gain / old) * 100 : listed.get(h.symbol)?.change, effect: before > 0 ? (gain / before) * 100 : 0 };
  }).filter((h) => Math.abs(h.effect) >= 0.005).sort((a, b) => b.effect - a.effect);
  const [up, down] = [moved.filter((h) => h.effect > 0).slice(0, 4), moved.filter((h) => h.effect < 0).slice(-4).reverse()];

  const own = all.holdings.flatMap((h) => { const i = listed.get(h.symbol); return h.shares > 0 && i?.kind === "stock" ? [i] : []; });
  const [stats, reported] = await Promise.all([loadMarket().catch(() => []), Promise.all(own.map((i) => loadReported(i.isin).then((r) => ({ i, r }), () => null)))]);
  const soon = reported.flatMap((x) => (x ? x.r.dividends.flatMap((d) => [
    ...(d.ex >= day && d.ex <= later(30) ? [{ date: d.ex, cell: text("{name}: from {date} on, buyers no longer get the dividend of {amount} EUR for one share.", { name: x.i.name, date: d.ex, amount: d.now }) }] : []),
    ...(d.pay && d.pay >= day && d.pay <= later(30) ? [{ date: d.pay, cell: text("{name} pays a dividend of {amount} EUR for one share on {date}.", { name: x.i.name, date: d.pay, amount: d.now }) }] : []),
  ]) : [])).sort((a, b) => a.date.localeCompare(b.date));
  const other: Cell[] = [
    ...stats.filter((s) => own.some((i) => i.symbol === s.symbol) && s.high > s.low).flatMap((s) => (s.last >= s.high ? [text("{name} closed at its highest price of a year.", { name: names.get(s.symbol)! })]
      : s.last <= s.low ? [text("{name} closed at its lowest price of a year.", { name: names.get(s.symbol)! })] : [])),
    ...soon.slice(0, 5).map((s) => s.cell),
    ...reported.flatMap((x) => (x ? x.r.results.filter((r) => r.published && r.published > later(-7) && r.published <= later(1)).map((r) => text("{name} published its earnings for {year}: {amount} EUR for one share.", { name: x.i.name, year: String(r.year), amount: r.now })) : [])),
    ...news.filter((n) => n.date === day).slice(0, 5).map((n) => (n.in.length > 0
      ? text("New in your script “{name}”: {symbols}", { name: n.name, symbols: n.in.slice(0, 8).join(", ") }) : text("No longer in your script “{name}”: {symbols}", { name: n.name, symbols: n.out.slice(0, 8).join(", ") }))),
  ];
  const head = [text("Name"), text("Change of the price"), text("Effect on the portfolio")];
  const rows = (list: typeof moved) => list.map((h): Cell[] => [names.get(h.symbol) ?? h.symbol, num(h.change, "percent"), num(h.effect, "percent")]);
  return [
    { title: text("The trading day {date}", { date: day }), head: [null, text("You"), index ?? null], rows: [row("That day", all.last - 1), row("1 week", Math.max(-1, all.dates.findLastIndex((d) => d <= later(-7)))), row("This year", periodStart(all, "YTD"))] },
    { title: text("What lifted the portfolio that day"), head, rows: rows(up) },
    { title: text("What pulled it down that day"), head, rows: rows(down) },
    { title: text("What else"), rows: other.map((c) => [c]) },
  ].filter((f) => f.rows.length > 0);
}

const KINDS: Record<string, Text> = { buy: "Purchase", sell: "Sale", dividend: "Dividend", split: "Share split", deposit: "Deposit", withdrawal: "Withdrawal", interest: "Interest", fee: "Fee" };
function entries(sources: Sources, words: string): Facts[] {
  const { portfolio: data, hideMoney, instruments } = sources;
  const ids = idsOf(sources);
  if (!data?.entries.length) throw new Error("The user has no entries in the portfolio yet.");
  const known = [...data.companies.map((c) => ({ symbol: c.symbol, name: c.name }) as Instrument), ...instruments];
  const wanted = words.trim() ? findAll(words, known).map((i) => i.symbol) : null;
  const found = data.entries.filter((e) => ids.includes(e.portfolio)).filter((e) => !wanted || (e.symbol && wanted.includes(e.symbol))).sort((a, b) => b.date.localeCompare(a.date));
  if (found.length === 0) throw new Error("The user has no entries for that.");
  return [{
    title: wanted ? text("Entries for {name}", { name: wanted.join(", ") }) : text("Entries of the portfolio"),
    head: [text("Date"), text("Type"), text("Symbol"), ...(hideMoney ? [] : [text("Shares"), text("Price"), text("Amount"), text("Fee")])],
    rows: found.slice(0, 30).map((e) => [e.date, text(KINDS[e.type]), e.symbol, ...(hideMoney ? [] : [num(e.shares, "number"), num(e.price, "money"), num(e.amount ?? (e.shares && e.price ? e.shares * e.price : null), "money"), num(e.fees || null, "money")])]),
    ...(found.length > 30 && { note: text("The newest {n} of {all}", { n: 30, all: found.length }) }),
  }];
}

const COLUMNS: Record<string, [Text, Unit]> = {
  ...Object.fromEntries(REPORT_WORDS.map((w) => [w.word, [w.name, w.unit]])),
  gain: ["Gain in %", "percent"], share: ["Part of the portfolio in %", "part"],
  market_cap: ["Market cap", "big"], volume: ["Volume", "number"], owned: ["Shares owned", "number"], average_price: ["Average price", "money"], days_held: ["Days held", "number"],
};
function table(items: Item[], hideMoney: boolean): Facts {
  const title = text("{n} found", { n: items.length });
  if (items.length === 0) return { title, rows: [], note: text("Nothing matches the conditions of this script.") };
  const all = items.map((x) => ({ x, values: valuesOf(x) }));
  const secret = hideMoney ? ["owned", "average_price"] : [];
  const keys = [...new Set(all.flatMap((r) => Object.keys(r.values)))].filter((k) => k !== "price" && !secret.some((s) => k.includes(s))).slice(0, 5);
  return {
    title,
    head: [text("Symbol"), text("Name"), text("Price"), text("Day"), ...keys.map((k) => (COLUMNS[k] ? text(COLUMNS[k][0]) : k === "group" ? text("Group") : readable(k)))],
    rows: all.slice(0, MOST_ROWS).map(({ x, values }) => {
      const i = "Derived" in x.item ? null : toInstrument(x.item);
      return [symbolOf(x), i?.name ?? null, num(i?.price, i?.kind === "index" ? "price" : "money"), num(i?.change, "percent"),
        ...keys.map((k): Cell => { const v = values[k]; return typeof v === "number" ? num(v, COLUMNS[k]?.[1] ?? "number") : v ?? null; })];
    }),
    ...(items.length > MOST_ROWS && { note: text("The first {n} of {all}", { n: MOST_ROWS, all: items.length }) }),
  };
}

function strategy(test: Backtest): Facts[] {
  const { dates, values, flows, trades, against } = test;
  const [own, other] = [growth(values, flows), growth(against.values, flows)];
  const time = years(dates);
  const [risks, otherRisks] = [risk(dates, own), risk(dates, other)];
  const sales = trades.filter((x) => x.gain !== undefined);
  const gains = gainsOf(test);
  const [end, otherEnd, paid] = [values.at(-1)!, against.values.at(-1)!, sum(flows)];
  return [{
    title: text("Strategy test from {from} to {to}", { from: dates[0], to: dates.at(-1)! }), head: [null, text("Strategy"), against.symbol ?? text("All equally")],
    rows: [
      [text("Money put in"), num(paid, "money"), num(paid, "money")],
      [text("Value at the end"), num(end, "money"), num(otherEnd, "money")],
      [text("Gain"), num(end - paid, "gain"), num(otherEnd - paid, "gain")],
      [text("Return"), num(own.at(-1), "percent"), num(other.at(-1), "percent")],
      [text("Return in a year"), num(aYear(own.at(-1)!, time), "percent"), num(aYear(other.at(-1)!, time), "percent")],
      [text("Biggest fall"), num(risks.fall.percent, "percent"), num(otherRisks.fall.percent, "percent")],
      [text("Ups and downs in a year"), num(risks.volatility, "part"), num(otherRisks.volatility, "part")],
      [text("Trades"), num(trades.length, "number"), null],
      [text("Sales"), num(sales.length, "number"), null],
      [text("Sold with a gain"), num(sales.length ? (sales.filter((x) => x.gain! > 0).length / sales.length) * 100 : null, "part"), null],
      [text("Fees paid"), num(test.from_fees + test.monthly_fees, "money"), null],
    ],
    note: text("Dividends are not in the result. Companies that left the exchange are missing, so it looks better than it would have been. With fewer than 30 sales, luck decides."),
  }, {
    title: text("What the companies brought"), rows: (gains.length > 8 ? [...gains.slice(0, 4), ...gains.slice(-4)] : gains).map(([symbol, gain]) => [symbol, num(gain, "gain")]),
  }];
}

function shown({ results: { items, test }, hideMoney }: Sources): Facts[] {
  if (test) return strategy(test);
  if (items) return [table(items, hideMoney)];
  throw new Error("No script has been run yet, so there are no results on the page.");
}

async function run(code: string, sources: Sources): Promise<Facts[]> {
  const { error } = await check(code, sources.instruments.map((i) => i.symbol));
  if (error) throw new Error(`This script has a mistake: ${error.english}`);
  if (hasChart(code)) throw new Error("A chart has no results to read. Use a script with FILTER, SORT or BACKTEST, or the lookup prices.");
  const data = sources.portfolio;
  const all = data && track(data, data.portfolios.map((p) => p.id));
  const response = await evaluate(code, usesPortfolio(code) ? (all ? positions(all) : []).filter((p) => sources.instruments.some((i) => i.symbol === p.symbol)) : undefined);
  const facts = response.backtest ? strategy(response.backtest) : [table(response.matching_items ?? [], sources.hideMoney)];
  return [{ ...facts[0], code }, ...facts.slice(1)];
}

/** "2024" and "2024-03" are the first day of it */
const dateOf = (v: string | undefined) => (v === undefined || v === "today" ? undefined : /^\d{4}$/.test(v) ? `${v}-01-01` : /^\d{4}-\d\d$/.test(v) ? `${v}-01` : v);

/** The words that a lookup can start with */
export const LOOKUPS = ["company", "prices", "market", "portfolio", "today", "risks", "entries", "results"];

/** Answers one line, or one whole script */
export async function look(ask: string, sources: Sources, isScript: boolean): Promise<Looked> {
  try {
    if (isScript) return { ask, facts: await run(ask, sources) };
    const [, word, rest] = ask.trim().match(/^(\w+):?\s*(.*)$/) ?? ["", "", ""];
    const setting = (name: string) => dateOf(rest.match(new RegExp(`\\b${name}\\s*=\\s*([\\w-]+)`))?.[1]);
    const words = rest.replace(/\b\w+\s*=\s*[\w-]+/g, "").replace(/[()"'[\]]/g, " ").replace(/[,\s]+$/, "");
    switch (word.toLowerCase()) {
      case "company": return { ask, facts: (await Promise.all(findAll(words, sources.instruments).slice(0, 3).map(company))).flat() };
      case "prices": return { ask, facts: await prices(findAll(words, sources.instruments), setting("from"), setting("to")) };
      case "market": return { ask, facts: await market(sources.instruments) };
      case "portfolio": return { ask, facts: portfolio(sources) };
      case "today": return { ask, facts: await today(sources) };
      case "risks": return { ask, facts: await risks(sources) };
      case "entries": return { ask, facts: entries(sources, words) };
      case "results": return { ask, facts: shown(sources) };
      default: throw new Error(`There is no lookup with the name ${word || ask}. There are ${LOOKUPS.join(", ")}, or a whole script.`);
    }
  } catch (e) {
    return { ask, facts: [], problem: e instanceof Error ? ("english" in e ? String(e.english) : e.message) : String(e) };
  }
}

// ---- for the model

const plain = (n: number, digits = Math.abs(n) > 0 && Math.abs(n) < 1 ? 4 : 2) => String(Number(n.toFixed(digits)));
function written(cell: Cell): string {
  if (cell === null) return "-";
  if (typeof cell === "string") return cell;
  if ("text" in cell) return cell.text.replace(/\{(\w+)\}/g, (_, name) => { const v = cell.values?.[name] ?? ""; return typeof v === "number" ? plain(v) : v; });
  const { n, as } = cell;
  const plus = n > 0 ? "+" : "";
  switch (as) {
    case "money": return `${plain(n, 2)} EUR`;
    case "gain": return `${plus}${plain(n, 2)} EUR`;
    case "percent": return `${plus}${plain(n, 2)}%`;
    case "part": return `${plain(n, 2)}%`;
    case "big": return Math.abs(n) >= 1e9 ? `${plain(n / 1e9)} billion EUR` : Math.abs(n) >= 1e6 ? `${plain(n / 1e6)} million EUR` : `${Math.round(n / 1000)} thousand EUR`;
    default: return plain(n);
  }
}

export function factsText({ ask, facts, problem }: Looked): string {
  if (problem) return `${ask}\nNothing was found: ${problem}`;
  return facts.map((f) => [
    written(f.title),
    ...(f.head ? [f.head.map(written).join(" | "), ...f.rows.map((r) => r.map(written).join(" | "))] : f.rows.map(([name, ...rest]) => (rest.length > 0 ? `${written(name)}: ${rest.map(written).join(", ")}` : `- ${written(name)}`))),
    ...(f.note ? [`Note: ${written(f.note)}`] : []),
  ].join("\n")).join("\n\n");
}

// ---- are the numbers of an answer true?

interface Written { value: number; digits: number }
/** All that a number can mean: "1.234" is a thousand in Slovenian and a bit more than one in English */
function readings(number: string): Written[] {
  const marks = number.match(/[.,]/g) ?? [];
  if (marks.length === 0) return [{ value: Number(number), digits: 0 }];
  const at = Math.max(number.lastIndexOf("."), number.lastIndexOf(","));
  const decimal = { value: Number(`${number.slice(0, at).replace(/[.,]/g, "")}.${number.slice(at + 1)}`), digits: number.length - at - 1 };
  const whole = { value: Number(number.replace(/[.,]/g, "")), digits: 0 };
  if (number.length - at - 1 !== 3) return [decimal];
  return new Set(marks).size === 2 ? [decimal] : marks.length > 1 ? [whole] : [decimal, whole];
}
const NUMBER = /\d+(?:[.,]\d+)*/g;

/**
 * Numbers of an answer that stand neither in what was looked up nor in the conversation: calculated by the model, or invented.
 * Without facts it is an explanation of a script, where only amounts of money are suspicious.
 */
export function strangeNumbers(answer: string, sources: string, hasFacts: boolean): string[] {
  const known = [...new Set(sources.match(NUMBER) ?? [])].flatMap((n) => readings(n).map((r) => r.value));
  const words = answer.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`/g, " ")
    .replace(/\d{4}-\d\d-\d\d/g, " ").replace(/\d{1,2}\.\s?\d{1,2}\.\s?\d{4}/g, " ") // dates
    .replace(/^\s*\d+[.)]\s/gm, " ").replace(/\d{1,2}\.?\s(?=\p{L}{3,}\s\d{4})/gu, " ").replace(/\p{L}[\w]*\d+/gu, " "); // "1. ", "3 March 2024", SBI10
  return [...new Set([...words.matchAll(NUMBER)].flatMap((m) => {
    const after = words.slice(m.index + m[0].length, m.index + m[0].length + 3);
    const all = readings(m[0]);
    const small = all[0].digits === 0 && !/^\s?[%€]/.test(after) && (all[0].value <= 31 || (all[0].value >= 1990 && all[0].value <= 2100));
    const fits = ({ value, digits }: Written) => known.some((k) => [1, 1e3, 1e6, 1e9].some((by) =>
      Math.abs(k / by - value) < 10 ** -digits || (digits === 0 && Math.abs(k / by - value) <= value * 0.01)));
    if (!hasFacts && !/^\s?€/.test(after) && words[m.index - 1] !== "€") return [];
    return small || all.some(fits) ? [] : [m[0] + (/^\s?%/.test(after) ? " %" : /^\s?€/.test(after) ? " €" : "")];
  }))];
}
