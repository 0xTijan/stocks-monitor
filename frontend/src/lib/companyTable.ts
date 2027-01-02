// The columns of the table with all companies. Every number comes from the same rows as the window of a company.
import type { Instrument } from "./api";
import { formatCompact, formatPercent, formatPrice, withEuro } from "./format";
import { Numbers, rowOf, show, usual, valueOf } from "./fundamentals";
import { t, Text } from "./language";
import { score, total } from "./score";

export interface Company { instrument: Instrument; /** Null while they are loading */ numbers: Numbers | null }
export interface Column {
  id: string; name: Text; /** Above a narrow column */ short?: Text; about?: Text; part: Text;
  of: (c: Company) => number | null; write: (v: number, c: Company) => string;
  /** The value between good and bad, for changes */ signed?: boolean;
  /** Where the best ones are */ lowFirst?: boolean;
}

const PRICE: Text = "Price and score";
const COST: Text = "What it costs";
const EARNS: Text = "What it earns";
const OWNS: Text = "What it owns and owes";

/** A row of the window: of today, or of the newest report */
function row(part: Text, key: string, when: "now" | "last" | "dividends", more: Partial<Column> = {}): Column {
  const found = rowOf(key, "company")!;
  const isMoney = found.unit === "money";
  return {
    id: key, name: found.label, about: found.about, part, signed: found.unit === "change",
    of: ({ numbers }) => {
      const moment = numbers && (when === "now" ? numbers.now : when === "last" ? numbers.all[0] : numbers.dividends[0]);
      return moment ? valueOf(key, moment) : null;
    },
    // the companies are too different in size for the same unit
    write: (v, { numbers }) => (isMoney ? withEuro(formatCompact(v)).replace("€-", "−€") : show(v, found.unit, numbers!.scale)),
    ...more,
  };
}
/** A score of two or three rules can't be compared with one of twenty */
const ENOUGH = 10;
const scoreOf = ({ numbers }: Company) => (numbers ? total(score(numbers)) : null);

export const COLUMNS: Column[] = [
  { id: "price", name: "Price", part: PRICE, of: (c) => c.instrument.price, write: formatPrice },
  { id: "change", name: "Change", part: PRICE, signed: true, of: (c) => c.instrument.change, write: formatPercent },
  { id: "score", name: "Score", about: "How many of its rules are met. The rules are in the window of the company. With fewer than 10 known there is no score here.", part: PRICE,
    of: (c) => { const s = scoreOf(c); return s && s.known >= ENOUGH ? (s.points / s.known) * 100 : null; },
    write: (_, c) => { const s = scoreOf(c)!; return `${s.points}/${s.known}`; } },
  row(COST, "market_value", "now"),
  row(COST, "pe", "now", { lowFirst: true }),
  { id: "pe_usual", name: "P/E against its usual one", short: "P/E against usual", about: "How much higher or lower P/E is than usual for this company in past years. Below zero it costs less than usual.", part: COST, lowFirst: true,
    of: ({ numbers }) => {
      const [now, past] = numbers ? [valueOf("pe", numbers.now), usual(numbers.all, (m) => valueOf("pe", m))] : [null, null];
      return now === null || !past ? null : (now / past.value - 1) * 100;
    }, write: (v, c) => show(v, "change", c.numbers!.scale) },
  row(COST, "pb", "now", { lowFirst: true }),
  row(COST, "ps", "now", { lowFirst: true }),
  row(COST, "ev_ebitda", "now", { lowFirst: true }),
  row(COST, "fcf_yield", "now"),
  row(COST, "dividend_yield", "now"),
  row(COST, "payout", "dividends", { name: "Share of the profit paid out", short: "Paid out" }),
  row(EARNS, "revenue", "last"),
  row(EARNS, "revenue_growth", "last"),
  row(EARNS, "owners_profit", "last"),
  row(EARNS, "profit_growth", "last"),
  row(EARNS, "net_margin", "last"),
  row(EARNS, "roe", "last", { short: "ROE" }),
  row(EARNS, "free_cash", "last"),
  row(OWNS, "equity_ratio", "last"),
  row(OWNS, "net_debt", "last", { lowFirst: true }),
  row(OWNS, "net_debt_ebitda", "last", { lowFirst: true }),
  row(OWNS, "current_ratio", "last"),
];
export const START_COLUMNS = ["price", "score", "pe", "pb", "dividend_yield", "roe", "profit_growth", "net_debt_ebitda"];
/** Always in the same order, so that a new column doesn't move the others */
export const columnsOf = (ids: string[]) => COLUMNS.filter((c) => ids.includes(c.id));
export const shortColumn = (c: Column) => t(c.short ?? c.name);

export interface TableSort { by: string; /** As people look for them: the cheap ones, or those that earn much */ best: boolean }
export const START_SORT: TableSort = { by: "score", best: true };
export const isDown = (c: Column, best: boolean) => best !== !!c.lowFirst;

/** Companies without the number stand at the end either way */
export function sorted(companies: Company[], { by, best }: TableSort): Company[] {
  const byName = (a: Company, b: Company) => a.instrument.name.localeCompare(b.instrument.name);
  const column = COLUMNS.find((c) => c.id === by);
  if (!column) return [...companies].sort((a, b) => (best ? 1 : -1) * byName(a, b));
  const down = isDown(column, best);
  return companies.map((c) => ({ c, v: column.of(c) })).sort((a, b) => {
    if (a.v === null || b.v === null) return Number(a.v === null) - Number(b.v === null) || byName(a.c, b.c);
    return (down ? b.v - a.v : a.v - b.v) || byName(a.c, b.c);
  }).map(({ c }) => c);
}
