"use client";

import { t, Text } from "@/lib/language";
import { Fragment, ReactNode, useState } from "react";
import { changeColor, countShares, formatOne, formatOwned, formatPercent, formatPrice, withPercent } from "@/lib/format";
import { dayGain, EntryType, Holding, holdingValue, Track } from "@/lib/portfolio";
import { isMetal } from "@/lib/metals";
import Logo from "../terminal/Logo";
import { Button, Icon } from "../terminal/ui";

export type Money = (v: number, sign?: boolean) => string;
type Key = "name" | "shares" | "average" | "price" | "value" | "weight" | "day" | "gain" | "dividends";

const COLUMNS: { key: Key; label: Text; className: string }[] = [
  { key: "name", label: "Company", className: "text-left!" },
  { key: "shares", label: "Shares", className: "max-lg:hidden" },
  { key: "average", label: "Average price", className: "max-lg:hidden" },
  { key: "price", label: "Price", className: "max-md:hidden" },
  { key: "value", label: "Value", className: "" },
  { key: "weight", label: "Share of total", className: "max-xl:hidden" },
  { key: "day", label: "Day", className: "max-md:hidden" },
  { key: "gain", label: "Gain", className: "" },
  { key: "dividends", label: "Dividends", className: "max-xl:hidden" },
];

const Gain = ({ euros, percent, money }: { euros: number; percent: number | null; money: Money }) => (
  <span className={`whitespace-nowrap ${changeColor(Math.abs(euros) < 0.005 ? 0 : euros)}`}>
    <span className="block">{money(euros, true)}</span>
    {percent !== null && <span className="block text-xs">{formatPercent(percent)}</span>}
  </span>
);

/** What is owned now. A row opens for the details and the usual actions. */
export default function Holdings({ isBusiness, track, nameOf, canOpen, money, onOpen, onNumbers, onAdd }: {
  /** Companies open with their business, which has the price too */ isBusiness: boolean; track: Track; nameOf: (symbol: string) => string; canOpen: (symbol: string) => boolean; money: Money;
  onOpen: (symbol: string) => void; onNumbers: (symbol: string) => void; onAdd: (type: EntryType, symbol: string) => void;
}) {
  const [sort, setSort] = useState<{ key: Key; down: boolean }>({ key: "value", down: true });
  const [open, setOpen] = useState<string | null>(null);
  // missing cash is a debt, not a part of the total
  const total = track.values[track.values.length - 1] - Math.min(0, track.cash);

  const rows = track.holdings.filter((h) => h.shares > 0).map((h) => {
    const value = holdingValue(h);
    const day = dayGain(h.values, h.flows, track.last);
    const before = value - day;
    return {
      h, name: nameOf(h.symbol), shares: h.shares, average: h.cost / h.shares, price: h.price, value, weight: total > 0 ? (value / total) * 100 : 0,
      day, dayPercent: before > 0 ? (day / before) * 100 : null,
      gain: value - h.cost, gainPercent: h.cost > 0 ? (value / h.cost - 1) * 100 : null, dividends: h.dividends,
    };
  }).sort((a, b) => {
    const [x, y] = [a[sort.key], b[sort.key]];
    const order = typeof x === "string" ? x.localeCompare(String(y)) : x - Number(y);
    return sort.down ? -order : order;
  });

  if (rows.length === 0) return <p className="text-sm text-muted">{t("You own no shares at the moment.")}</p>;
  const detail = (label: string, value: ReactNode) => <div key={label}><dt className="text-xs text-muted">{label}</dt><dd className="tabular-nums">{value}</dd></div>;

  return (
    <table className="w-full text-sm tabular-nums">
      <thead>
        <tr className="border-b border-line text-xs text-muted">
          {COLUMNS.map((c) => (
            <th key={c.key} scope="col" aria-sort={sort.key === c.key ? (sort.down ? "descending" : "ascending") : undefined} className={`px-2 text-right font-normal first:pl-0 last:pr-0 max-xl:nth-last-2:pr-0 ${c.className}`}>
              <button type="button" className={`h-9 hover:text-ink ${sort.key === c.key ? "font-semibold text-ink" : ""}`}
                onClick={() => setSort({ key: c.key, down: sort.key === c.key ? !sort.down : c.key !== "name" })}>{t(c.label)}{sort.key === c.key ? (sort.down ? " ↓" : " ↑") : ""}</button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="text-right">
        {rows.map((r) => (
          <Fragment key={r.h.symbol}>
            <tr className={`cursor-pointer border-b border-line/60 hover:bg-ink/5 ${open === r.h.symbol ? "bg-ink/5" : ""}`} onClick={() => setOpen(open === r.h.symbol ? null : r.h.symbol)}>
              <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                <button type="button" aria-expanded={open === r.h.symbol} className="flex w-full items-center gap-2.5 text-left">
                  <Logo symbol={r.h.symbol} size={30} />
                  <span className="min-w-0"><span className="block font-medium">{r.name}</span><span className="block text-xs text-muted">{r.h.symbol}<span className="lg:hidden">, {countShares(r.h.symbol, r.shares)}</span></span></span>
                </button>
              </th>
              <td className="px-2 max-lg:hidden">{formatOwned(r.h.symbol, r.shares)}</td>
              <td className="px-2 max-lg:hidden">{formatPrice(r.average)}</td>
              <td className="px-2 max-md:hidden">{r.price > 0 ? formatPrice(r.price) : "–"}{r.h.estimated && r.price > 0 && <span className="block text-xs text-muted">{t("your last trade")}</span>}</td>
              <td className="px-2 font-medium">{money(r.value)}</td>
              <td className="px-2 max-xl:hidden">{withPercent(formatOne(r.weight))}</td>
              <td className="px-2 max-md:hidden"><Gain euros={r.day} percent={r.dayPercent} money={money} /></td>
              <td className="pl-2 max-xl:pr-0 xl:px-2"><Gain euros={r.gain} percent={r.gainPercent} money={money} /></td>
              <td className="pl-2 max-xl:hidden">{r.dividends > 0 ? money(r.dividends) : "–"}</td>
            </tr>
            {open === r.h.symbol && (
              <tr className="border-b border-line/60 bg-ink/5 text-left">
                <td colSpan={COLUMNS.length} className="px-2 pb-3 pt-2">
                  {r.h.estimated && <p className="mb-2 text-xs text-muted">{t("The exchange has not sent prices for this company yet, so the price of your last trade is used.")}</p>}
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                    {detail(t("Average price, with fees"), formatPrice(r.average))}
                    {detail(t("Price"), r.price > 0 ? formatPrice(r.price) : "–")}
                    {detail(t("Paid for these shares"), money(r.h.cost))}
                    {detail(t("Share of total"), withPercent(formatOne(r.weight)))}
                    {detail(t("Day"), <span className={changeColor(r.day)}>{money(r.day, true)}</span>)}
                    {detail(t("From sold shares"), <span className={changeColor(r.h.realized)}>{money(r.h.realized, true)}</span>)}
                    {detail(t("Dividends"), money(r.dividends))}
                    {detail(t("Everything together"), <span className={changeColor(r.gain + r.h.realized + r.dividends)}>{money(r.gain + r.h.realized + r.dividends, true)}</span>)}
                  </dl>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {canOpen(r.h.symbol) && (!isBusiness || isMetal(r.h.symbol)) && <Button className="border border-line" onClick={() => onOpen(r.h.symbol)}><Icon name="chart" size={16} />{isBusiness ? t("Price") : t("Chart")}</Button>}
                    {canOpen(r.h.symbol) && !isMetal(r.h.symbol) && <Button className="border border-line" onClick={() => onNumbers(r.h.symbol)}><Icon name="ledger" size={16} />{t("Fundamentals")}</Button>}
                    {canOpen(r.h.symbol) && <Button className="border border-line" onClick={() => onAdd("buy", r.h.symbol)}>{t("Buy more")}</Button>}
                    <Button className="border border-line" onClick={() => onAdd("sell", r.h.symbol)}>{t("Sell")}</Button>
                    {!isMetal(r.h.symbol) && <Button className="border border-line" onClick={() => onAdd("dividend", r.h.symbol)}>{t("Dividend")}</Button>}
                  </div>
                </td>
              </tr>
            )}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}
