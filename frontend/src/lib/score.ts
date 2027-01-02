// The score of a company and what stands out, by fixed rules that the window shows. Nothing here is decided by an AI.
import { formatDigits, withPercent } from "./format";
import { ebitda, has, netDebt, Numbers, usual, valueOf, yearlyGrowth } from "./fundamentals";
import { t, Text } from "./language";

export type PartOf = "value" | "growth" | "safety" | "dividends";
export interface Rule { /** What a yes means */ text: string; /** Null when a number is missing */ met: boolean | null; /** The number that decided */ found: string }
export interface ScorePart { id: PartOf; label: Text; rules: Rule[]; points: number; known: number }
/** With fewer answers a part says nothing */
export const LEAST = 3;

const times = (v: number) => formatDigits(v, 1);
const part = (v: number) => withPercent(formatDigits(v, 1));
const change = (v: number) => `${v >= 0.05 ? "+" : ""}${part(v)}`;
const MISSING = "–";

function rule(text: string, value: number | null, met: (v: number) => boolean, write: (v: number) => string): Rule {
  return { text, met: value === null ? null : met(value), found: value === null ? MISSING : write(value) };
}
/** Compared with the usual value of this company in the past. A company with a loss is not cheap. */
function belowUsual(text: Text, { all, now }: Numbers, key: string): Rule {
  const [value, past] = [valueOf(key, now), usual(all, (m) => valueOf(key, m))];
  return { text: t(text), met: value === null || !past ? null : value < past.value, found: value === null || !past ? MISSING : t("{now}, usually {usual}", { now: times(value), usual: times(past.value) }) };
}
const losses = ({ all }: Numbers) => { const known = all.filter((m) => has(m.main.owners_profit)); return known.length < 3 ? null : known.filter((m) => m.main.owners_profit! < 0).length; };

export function score(n: Numbers): ScorePart[] {
  const { all, now, kind, dividends } = n;
  const last = all[0];
  const at = (key: string, m = last) => (m ? valueOf(key, m) : null);
  const isCompany = kind === "company";
  const grown = (key: string) => yearlyGrowth(all, (m) => valueOf(key, m))?.value ?? null;
  const hasLoss = has(now.eps) && now.eps <= 0;
  const pe = (limit: number): Rule => ({ ...rule(t("P/E below {n}", { n: limit }), at("pe", now), (v) => v < limit, times), ...(hasLoss && { met: false, found: t("loss") }) });
  const priceBook = isCompany ? 1.5 : 1.2;

  // a business that earns nothing can't pay its debt
  const [debt, earned] = last ? [netDebt(last), ebitda(last)] : [null, null];
  const debtRule: Rule = !has(debt) ? rule(t("Net debt below 3 years of EBITDA"), null, () => false, times)
    : debt <= 0 ? { text: t("Net debt below 3 years of EBITDA"), met: true, found: t("more money than debt") }
    : { text: t("Net debt below 3 years of EBITDA"), met: has(earned) ? earned > 0 && debt / earned < 3 : null, found: !has(earned) ? MISSING : earned > 0 ? times(debt / earned) : t("loss") };
  const noLoss = rule(t("No year with a loss"), losses(n), (v) => v === 0, (v) => (v === 0 ? t("{n} years with a profit", { n: all.filter((m) => has(m.main.owners_profit)).length }) : t("years with a loss: {n}", { n: v })));
  const own = (limit: number) => rule(t("Equity at least {n} of everything", { n: withPercent(limit) }), at("equity_ratio"), (v) => v >= limit, part);

  const past = dividends.slice(0, 5);
  const everyYear = past.length < 5 || past.some((m) => m.dividends === null) ? null : past.filter((m) => m.dividends! > 0).length;
  const before = dividends[3];
  const paidOut = dividends.find((m) => has(valueOf("payout", m)));

  const parts: [PartOf, Text, Rule[]][] = [
    ["value", "Price", [
      pe(isCompany ? 15 : 12),
      hasLoss ? { ...belowUsual("P/E lower than usual", n, "pe"), met: false, found: t("loss") } : belowUsual("P/E lower than usual", n, "pe"),
      rule(t("P/B below {n}", { n: times(priceBook) }), at("pb", now), (v) => v < priceBook, times),
      ...(isCompany ? [
        rule(t("EV/EBITDA below {n}", { n: 8 }), at("ev_ebitda", now), (v) => v < 8, times),
        rule(t("Free cash flow at least {n} of the price", { n: withPercent(5) }), at("fcf_yield", now), (v) => v >= 5, part),
      ] : [belowUsual("P/B lower than usual", n, "pb"), rule(t("Earnings at least {n} of the price", { n: withPercent(10) }), at("earnings_yield", now), (v) => v >= 10, part)]),
    ]],
    ["growth", "Growth", [
      rule(t("Revenue grew in the last year"), at("revenue_growth"), (v) => v > 0, change),
      rule(t("Net profit grew in the last year"), at("profit_growth"), (v) => v > 0, change),
      rule(t("Revenue grew by at least {n} a year", { n: withPercent(3) }), grown("revenue"), (v) => v >= 3, change),
      rule(t("Net profit grew by at least {n} a year", { n: withPercent(5) }), grown("owners_profit"), (v) => v >= 5, change),
      rule(t("Return on equity at least {n}", { n: withPercent(10) }), at("roe"), (v) => v >= 10, part),
    ]],
    ["safety", "Safety", isCompany ? [
      own(40), debtRule,
      rule(t("Enough to pay the bills of a year (current ratio above 1)"), at("current_ratio"), (v) => v > 1, times),
      noLoss,
      rule(t("Free cash flow above zero"), at("free_cash"), (v) => v > 0, (v) => t(v > 0 ? "yes, in {year}" : "no, in {year}", { year: last.year })),
    ] : [
      own(kind === "bank" ? 8 : 15),
      rule(t(kind === "bank" ? "Net profit at least {n} of assets" : "Net profit at least {n} of revenue", { n: withPercent(kind === "bank" ? 1 : 5) }), at(kind === "bank" ? "roa" : "net_margin"), (v) => v >= (kind === "bank" ? 1 : 5), part),
      noLoss,
      rule(t("Net profit didn’t fall by more than a quarter"), at("profit_growth"), (v) => v > -25, change),
      rule(t("Equity of the owners grew"), last?.before && has(last.main.owners_equity) && (last.before.main.owners_equity ?? 0) > 0 ? (last.main.owners_equity / last.before.main.owners_equity! - 1) * 100 : null, (v) => v > 0, change),
    ]],
    ["dividends", "Dividends", [
      rule(t("Yield at least {n}", { n: withPercent(3) }), at("dividend_yield", now), (v) => v >= 3, part),
      rule(t("Yield at least {n}", { n: withPercent(5) }), at("dividend_yield", now), (v) => v >= 5, part),
      rule(t("Paid in each of the last 5 years"), everyYear, (v) => v === 5, (v) => t("{n} of {all}", { n: v, all: 5 })),
      rule(t("Dividend higher than 3 years before"), before && has(before.dividends) && before.dividends > 0 && has(dividends[0].dividends) ? (dividends[0].dividends / before.dividends - 1) * 100 : null, (v) => v > 0, change),
      rule(t("Paid a dividend of at most {n} of the profit", { n: withPercent(75) }), paidOut ? valueOf("payout", paidOut) : null, (v) => v > 0 && v <= 75, part),
    ]],
  ];
  return parts.map(([id, label, rules]) => ({ id, label, rules, points: rules.filter((r) => r.met).length, known: rules.filter((r) => r.met !== null).length }));
}
/** Parts with too few numbers don't count */
export function total(parts: ScorePart[]) {
  const counted = parts.filter((p) => p.known >= LEAST);
  return { points: counted.reduce((n, p) => n + p.points, 0), known: counted.reduce((n, p) => n + p.known, 0) };
}

// ---- what stands out

export interface Remark { tone: "good" | "bad" | "note"; text: string; /** The row with the numbers */ row: string; /** Higher ones are shown first */ weight: number }
const MOST = 7;

export function remarks(n: Numbers): Remark[] {
  const { all, now, kind, dividends } = n;
  const last = all[0];
  const found: Remark[] = [];
  const say = (weight: number, tone: Remark["tone"], row: string, text: Text, values?: Record<string, string | number>) => found.push({ weight, tone, row, text: t(text, values) });
  const at = (key: string) => (last ? valueOf(key, last) : null);

  const pe = valueOf("pe", now);
  const usualPe = usual(all, (m) => valueOf("pe", m));
  const usualEps = usual(all.slice(1), (m) => m.eps);
  const isJump = has(now.eps) && !!usualEps && usualEps.value > 0 && now.eps > 2 * usualEps.value && now.eps > 1.5 * (all[1]?.eps ?? 0);
  if (isJump) say(95, "note", "eps", "Earnings per share are {n} times as high as usual. If that was a one-time profit, P/E looks too low.", { n: times(now.eps! / usualEps!.value) });
  if (pe !== null && usualPe) {
    const away = (pe / usualPe.value - 1) * 100;
    if (Math.abs(away) >= 20) say(isJump ? 50 : 80, isJump ? "note" : away < 0 ? "good" : "bad", "pe", away < 0 ? "P/E is {now}, which is {part} lower than usual in {years} years." : "P/E is {now}, which is {part} higher than usual in {years} years.", { now: times(pe), part: withPercent(formatDigits(Math.abs(away), 0)), years: usualPe.years });
  }
  const pb = valueOf("pb", now);
  if (pb !== null && pb < 1) say(60, "good", "pb", "The shares cost less than the equity in the books (P/B {n}).", { n: formatDigits(pb, 2) });

  const profits = all.filter((m) => has(m.main.owners_profit));
  const profit = last?.main.owners_profit;
  if (has(profit)) {
    const change = at("profit_growth");
    let years = 0;
    while (all[years]?.before && (valueOf("profit_growth", all[years]) ?? -1) > 0) years++;
    if (profit < 0) say(100, "bad", "owners_profit", "The company made a loss in {year}.", { year: last.year });
    else if (years >= 3) say(75, "good", "owners_profit", "Net profit has grown {years} years in a row.", { years });
    else if (profits.length >= 4 && profits.every((m) => m === last || m.main.owners_profit! < profit)) say(70, "good", "owners_profit", "Net profit of {year} was the highest since {first}.", { year: last.year, first: profits.at(-1)!.year });
    else if (change !== null && change <= -20) say(85, "bad", "owners_profit", "Net profit fell by {part} in {year}.", { part: withPercent(formatDigits(-change, 0)), year: last.year });
    const cash = last.main.operating_cash;
    if (kind === "company" && profit > 0 && has(cash) && cash < profit / 2) say(78, "bad", "operating_cash", "Much less money came in than the profit says: {part} of it in {year}.", { part: withPercent(formatDigits(Math.max(0, cash / profit) * 100, 0)), year: last.year });
  }
  const sales = at("revenue_growth");
  if (sales !== null && sales <= -10) say(65, "bad", "revenue", "Revenue fell by {part} in {year}.", { part: withPercent(formatDigits(-sales, 0)), year: last.year });
  const roe = at("roe");
  if (roe !== null && roe >= 15) say(55, "good", "roe", "It earns a lot with the money of its owners: {part} in {year}.", { part: part(roe), year: last.year });

  const debt = last && kind === "company" ? netDebt(last) : null;
  const years = at("net_debt_ebitda");
  if (debt !== null && debt <= 0) say(58, "good", "net_debt", "It has more money than debt.");
  else if (years !== null && years > 4) say(88, "bad", "net_debt_ebitda", "The debt is high: {n} years of EBITDA.", { n: times(years) });

  const [year, before] = dividends;
  const dividendYield = valueOf("dividend_yield", now);
  const usualYield = usual(dividends, (m) => valueOf("dividend_yield", m));
  let raised = 0;
  while (dividends[raised]?.before && (valueOf("dividend_growth", dividends[raised]) ?? 0) > 0) raised++;
  if (dividendYield === 0 && dividends.some((m) => (m.dividends ?? 0) > 0)) say(90, "bad", "dividend", "It paid no dividend in the last 12 months.");
  else if (dividendYield !== null && dividendYield >= 5) say(72, "good", "dividend_yield", usualYield ? "Dividends of the last 12 months are {part} of the price, usually {usual}." : "Dividends of the last 12 months are {part} of the price.", { part: part(dividendYield), usual: usualYield ? part(usualYield.value) : "" });
  if (raised >= 3) say(68, "good", "dividend", "The dividend has grown {years} years in a row.", { years: raised });
  else if (year && before && has(year.dividends) && (before.dividends ?? 0) > 0 && year.dividends > 0 && year.dividends <= 0.8 * before.dividends!) say(76, "bad", "dividend", "The dividend of {year} was {part} lower than the year before.", { year: year.year, part: withPercent(formatDigits((1 - year.dividends / before.dividends!) * 100, 0)) });
  const paid = year && valueOf("payout", year);
  if (has(paid) && paid > 100) say(82, "bad", "payout", "In {year} it paid out more than it earned: {part} of the profit.", { year: year.year, part: withPercent(formatDigits(paid, 0)) });

  const old = last && (last.year as number) < new Date().getFullYear() - 2;
  if (old) say(99, "note", "owners_profit", "The newest numbers are from {year}, so much may have changed.", { year: last.year });
  return found.sort((a, b) => b.weight - a.weight).slice(0, MOST);
}
