"use client";

import { useState } from "react";
import { COLUMNS } from "@/lib/companyTable";
import { changeColor, countShares, formatDate, formatDigits, formatOne, formatPercent, formatPrice, withEuro, withPercent } from "@/lib/format";
import { t, Text } from "@/lib/language";
import { sum } from "@/lib/portfolio";
import { Part, PortfolioBusiness } from "@/lib/portfolioBusiness";
import Bars from "../company/Bars";
import Logo from "../terminal/Logo";
import { Button } from "../terminal/ui";
import type { Money } from "./Holdings";
import { Section } from "./Insights";

const FIRST = 8;
const times = (v: number | null) => (v === null ? "–" : formatDigits(v, 2));
const part = (v: number | null) => (v === null ? "–" : withPercent(formatDigits(v, 1)));

/** All companies together, as if they were one */
function Together({ b, nameOf, money }: { b: PortfolioBusiness; nameOf: (s: string) => string; money: Money }) {
  const [last, before] = [b.years.at(-1), b.years.at(-2)];
  const growth = last && before && before.profit > 0 ? (last.profit / before.profit - 1) * 100 : null;
  const tiles: [Text, string, string][] = [
    ["P/E", times(b.pe), b.pe === null ? t("There is no profit to compare with.") : t("You pay {price} for 1 € of yearly profit", { price: withEuro(formatPrice(b.pe)) })],
    ["Dividend yield", part(b.dividendYield), t("Of the last 12 months, before tax")],
    ["Return on equity (ROE)", part(b.roe), t("What the companies earn with the money of their owners")],
    ["Net debt / EBITDA", times(b.debt), t("Years to pay all debts. Without banks and insurers.")],
    ["P/B", times(b.pb), t("Price against what stands in the books")],
    ["Your part of the sales", b.sales === null ? "–" : money(b.sales), t("In the year of the newest reports")],
  ];
  return (
    <Section title={t("Your companies as one")} about={t("Everything you own, added up by how many shares you have")} className="@container">
      <div className="grid gap-x-8 gap-y-5 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <p className="text-xs text-muted">{t("Your share of the yearly profit")}</p>
          <p className="font-display text-3xl font-semibold tabular-nums">{b.profit === null ? "–" : money(b.profit)}</p>
          <p className="text-sm text-muted">{growth !== null && <><span className={changeColor(growth)}>{formatPercent(growth)}</span> {t("with the same shares as in {year}", { year: before!.year })}</>}</p>
          {b.years.length > 1 && (
            <div className="mt-3">
              <Bars bars={b.years.map((y) => ({ label: String(y.year), value: y.profit }))} format={(v) => money(v)} label={t("What today’s shares earned")} height={130} />
              <p className="mt-1 text-xs text-muted">{t("What today’s shares earned")}</p>
            </div>
          )}
        </div>
        <dl className="grid grid-cols-2 content-start gap-2 @lg:grid-cols-3 @2xl:grid-cols-2 @4xl:grid-cols-3">
          {tiles.map(([name, value, about]) => (
            <div key={name} className="rounded-xl bg-ink/5 p-3"><dt className="text-xs text-muted">{t(name)}</dt><dd><span className="block font-display text-xl font-semibold tabular-nums">{value}</span><span className="block text-xs text-muted">{about}</span></dd></div>
          ))}
        </dl>
      </div>
      {b.missing.length > 0 && <p className="mt-3 text-xs text-muted">{t("Not counted, because there are no business numbers: {names}.", { names: b.missing.map(nameOf).join(", ") })}</p>}
    </Section>
  );
}

/** Dividends of the next 12 months: announced ones, and those of last year again */
function Expected({ b, cost, nameOf, money, onOpen }: { b: PortfolioBusiness; /** Paid for the shares that are still owned */ cost: number; nameOf: (s: string) => string; money: Money; onOpen: (symbol: string) => void }) {
  const [all, setAll] = useState(false);
  const total = sum(b.income.map((i) => i.amount));
  const announced = sum(b.income.filter((i) => i.announced).map((i) => i.amount));
  return (
    <Section title={t("Expected dividends")} about={t("In the next 12 months, before tax and fees")}>
      {b.income.length === 0 ? <p className="text-sm text-muted">{t("Nothing is announced, and your companies paid nothing in the last year.")}</p> : (
        <div className="text-sm tabular-nums">
          <p><span className="font-display text-3xl font-semibold">{money(total)}</span>{cost > 0 && <span className="text-muted"> {t("{part} of what you paid", { part: withPercent(formatOne((total / cost) * 100)) })}</span>}</p>
          <p className="text-muted">{announced > 0 ? t("{amount} of it is already announced.", { amount: money(announced) }) : t("None of it is announced yet.")} {announced < total && t("The rest is an estimate: what was paid a year before, for the shares you own now.")}</p>
          <ul className="mt-3">
            {(all ? b.income : b.income.slice(0, FIRST)).map((i) => (
              <li key={`${i.symbol}${i.date}${i.each}`} className="flex items-center gap-3 border-t border-line/60 py-1.5">
                <button type="button" tabIndex={-1} aria-hidden onClick={() => onOpen(i.symbol)}><Logo symbol={i.symbol} size={26} /></button>
                <div className="min-w-0 flex-1 leading-snug">
                  <button type="button" className="block max-w-full truncate font-medium hover:underline" onClick={() => onOpen(i.symbol)}>{nameOf(i.symbol)}</button>
                  <span className="block text-xs text-muted">{i.announced ? formatDate(i.date) : t("around {date}", { date: formatDate(i.date) })}{!i.isPayment && `, ${t("first day without")}`}</span>
                </div>
                <div className="text-right leading-snug">
                  <span className={`block ${i.announced ? "font-semibold" : ""}`}>{i.announced ? "" : "≈ "}{money(i.amount)}</span>
                  <span className="block text-xs text-muted">{i.announced ? t("announced") : t("estimate")}</span>
                </div>
              </li>
            ))}
          </ul>
          {!all && b.income.length > FIRST && <Button className="mt-2 border border-line" onClick={() => setAll(true)}>{t("Show all {n}", { n: b.income.length })}</Button>}
        </div>
      )}
    </Section>
  );
}

const number = (id: string) => { const c = COLUMNS.find((x) => x.id === id)!; return (p: Part) => c.of(p.company); };
const written = (id: string, p: Part) => { const c = COLUMNS.find((x) => x.id === id)!; const v = c.of(p.company); return v === null ? "–" : c.write(v, p.company); };
interface Column { id: string; name: Text; className?: string; of: (p: Part) => number | null; write: (p: Part, money: Money) => string; lowFirst?: boolean; signed?: boolean }
const PARTS: Column[] = [
  { id: "value", name: "Value", className: "max-md:hidden", of: (p) => p.value, write: (p, money) => money(p.value) },
  { id: "profit", name: "Your profit", of: (p) => p.profit, write: (p, money) => (p.profit === null ? "–" : money(p.profit)) },
  { id: "profit_growth", name: "Change of the profit", className: "max-lg:hidden", signed: true, of: number("profit_growth"), write: (p) => written("profit_growth", p) },
  { id: "pe", name: "P/E", lowFirst: true, of: number("pe"), write: (p) => written("pe", p) },
  { id: "dividend_yield", name: "Dividend yield", className: "max-md:hidden", of: number("dividend_yield"), write: (p) => written("dividend_yield", p) },
  { id: "net_debt", name: "Your part of the debt", className: "max-xl:hidden", lowFirst: true, of: (p) => p.netDebt, write: (p, money) => (p.netDebt === null ? "–" : money(p.netDebt)) },
  { id: "net_debt_ebitda", name: "Net debt / EBITDA", className: "max-lg:hidden", lowFirst: true, of: number("net_debt_ebitda"), write: (p) => written("net_debt_ebitda", p) },
  { id: "score", name: "Score", of: number("score"), write: (p) => written("score", p) },
];

/** What belongs to the user of each company */
function PartsTable({ b, nameOf, money, onOpen }: { b: PortfolioBusiness; nameOf: (s: string) => string; money: Money; onOpen: (symbol: string) => void }) {
  const [sort, setSort] = useState({ id: "value", down: true });
  const column = PARTS.find((c) => c.id === sort.id)!;
  // those without the number stand at the end either way
  const rows = b.parts.map((p) => ({ p, v: column.of(p) })).sort((x, y) => (x.v === null || y.v === null ? Number(x.v === null) - Number(y.v === null) : sort.down ? y.v - x.v : x.v - y.v)).map(({ p }) => p);
  return (
    <Section title={t("Your part of each company")} about={t("A click opens the company")}>
      <table className="w-full text-sm tabular-nums">
        <thead><tr className="border-b border-line text-xs text-muted">
          <th scope="col" className="pr-2 text-left font-normal">{t("Company")}</th>
          {PARTS.map((c) => (
            <th key={c.id} scope="col" aria-sort={sort.id === c.id ? (sort.down ? "descending" : "ascending") : undefined} className={`pl-3 text-right font-normal ${c.className ?? ""}`}>
              <button type="button" className={`min-h-9 text-right hover:text-ink ${sort.id === c.id ? "font-semibold text-ink" : ""}`} onClick={() => setSort({ id: c.id, down: sort.id === c.id ? !sort.down : !c.lowFirst })}>{t(c.name)}{sort.id === c.id ? (sort.down ? " ↓" : " ↑") : ""}</button>
            </th>
          ))}
        </tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.symbol} className="cursor-pointer border-b border-line/60 text-right hover:bg-ink/5" onClick={() => onOpen(p.symbol)}>
              <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                <button type="button" className="flex items-center gap-2.5 text-left"><Logo symbol={p.symbol} size={30} />
                  <span className="min-w-0"><span className="block font-medium">{nameOf(p.symbol)}</span><span className="block text-xs text-muted">{countShares(p.symbol, p.shares)}</span></span></button>
              </th>
              {PARTS.map((c) => <td key={c.id} className={`pl-3 ${c.className ?? ""} ${c.signed ? changeColor(c.of(p)) : ""}`}>{c.write(p, money)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}

/** The part of the portfolio page that is only there in the fundamentals focus */
export default function Business({ business, cost, nameOf, money, onOpen }: { /** Null while it is loading */ business: PortfolioBusiness | null; cost: number; nameOf: (s: string) => string; money: Money; onOpen: (symbol: string) => void }) {
  if (!business) return <p className="px-1 py-6 text-sm text-muted">{t("Loading…")}</p>;
  const expected = <Expected b={business} cost={cost} nameOf={nameOf} money={money} onOpen={onOpen} />;
  if (business.parts.length === 0) return expected;
  return (
    <>
      <div className="cells grid items-start gap-3 max-md:gap-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="cells flex min-w-0 flex-col gap-3 max-md:gap-2">
          <Together b={business} nameOf={nameOf} money={money} />
          <PartsTable b={business} nameOf={nameOf} money={money} onOpen={onOpen} />
        </div>
        {expected}
      </div>
    </>
  );
}
