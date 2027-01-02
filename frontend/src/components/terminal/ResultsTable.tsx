"use client";

import { t, tData, Text } from "@/lib/language";
import { useMemo, useState } from "react";
import { toInstrument } from "@/lib/api";
import { changeColor, formatCompact, formatPercent, formatPrice, formatTwo, withPercent } from "@/lib/format";
import Logo from "./Logo";
import { Icon } from "./ui";
import { REPORT_WORDS, reportWord } from "@/lib/reportWords";
import { readable } from "@/lib/script";
import { Item } from "@/types/types";

type Cell = string | number | null;
interface Row { id: string; isCompany: boolean; group: string | null; cells: Record<string, Cell> }

const LABELS: Record<string, Text> = {
  symbol: "Symbol", name: "Name", price: "Price", change: "Change", market_cap: "Market cap", country: "Country",
  ...Object.fromEntries(REPORT_WORDS.map((w) => [w.word, w.name])),
  sector_id: "Sector", sector: "Sector", volume: "Volume", owned: "Shares owned", average_price: "Average price", gain: "Gain in %", share: "Part of the portfolio in %", days_held: "Days held", quantity: "Shares", mic: "Exchange", isin: "ISIN",
};
export const columnName = (key: string) => LABELS[key] ? t(LABELS[key]) : readable(key);

function toRow({ item, extra_data }: Item): Row {
  const extra: Record<string, Cell> = {};
  for (const [key, value] of extra_data) extra[key] = "Number" in value ? value.Number : value.Text;
  const { group = null, ...rest } = extra;
  if ("Derived" in item) return { id: item.Derived.id, isCompany: false, group: group as string | null, cells: { symbol: item.Derived.id, ...rest } };
  const i = toInstrument(item);
  return {
    id: i.symbol, isCompany: i.kind === "stock",
    group: group as string | null,
    cells: { ...rest, symbol: i.symbol, name: tData(i.name), price: i.price, change: i.change, market_cap: i.marketCap, country: i.country && tData(i.country) },
  };
}

function show(key: string, value: Cell | undefined) {
  if (value === null || value === undefined || value === "") return "–";
  if (typeof value === "string") return value;
  if (key === "change") return formatPercent(value);
  if (key === "market_cap" || key === "quantity" || key === "volume" || key === "turnover") return formatCompact(value);
  switch (reportWord(key)?.unit) {
    case "big": return formatCompact(value);
    case "part": return withPercent(formatTwo(value));
    case "percent": return formatPercent(value);
    default: return formatPrice(value);
  }
}

/** Columns of every result */
const KEYS = ["symbol", "name", "price", "change", "market_cap", "country"];

export default function ResultsTable({ items, current, hideNumbers, onPick, onNumbers }: { items: Item[] | null; current: string; /** What the script calculated could show how much money there is */ hideNumbers?: boolean; onPick: (symbol: string) => void; /** Opens the window with the business of a company */ onNumbers?: (symbol: string) => void }) {
  const [sort, setSort] = useState<{ key: string; down: boolean; items: Item[] | null } | null>(null);
  const rows = useMemo(() => (items ?? []).map(toRow), [items]);
  // a new result comes in the order of its script
  const active = sort?.items === items ? sort : null;

  if (!items) return <p className="px-4 py-8 text-center text-sm text-muted">{t("Run a screen in the Script tab to see matching stocks here.")}</p>;
  if (rows.length === 0) return <p className="px-4 py-8 text-center text-sm text-muted">{t("Nothing matches the conditions of this script.")}</p>;

  const keys = [...KEYS];
  for (const r of rows) for (const k of Object.keys(r.cells)) if (!keys.includes(k)) keys.push(k);
  const isNumber = (key: string) => rows.some((r) => typeof r.cells[key] === "number");

  const sorted = active
    ? [...rows].sort((a, b) => {
        const [x, y] = [a.cells[active.key] ?? null, b.cells[active.key] ?? null];
        if (x === null || y === null) return Number(x === null) - Number(y === null);
        const order = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
        return active.down ? -order : order;
      })
    : rows;
  const groups = [...new Set(sorted.map((r) => r.group))];

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <table className="w-full whitespace-nowrap text-sm">
        <thead className="sticky top-0 z-10 bg-panel text-xs text-muted">
          <tr>
            {keys.map((k) => (
              <th key={k} aria-sort={active?.key === k ? (active.down ? "descending" : "ascending") : undefined}
                className={`p-0 font-normal ${isNumber(k) ? "text-right" : "text-left"} ${k === "symbol" ? "sticky left-0 bg-panel" : ""}`}>
                <button type="button" className="h-8 px-3 hover:text-ink"
                  onClick={() => setSort({ key: k, down: active?.key === k ? !active.down : isNumber(k), items })}>
                  {columnName(k)}{active?.key === k ? (active.down ? " ↓" : " ↑") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group ?? ""}>
            {(group || groups.length > 1) && (
              <tr><th colSpan={keys.length} className="bg-raised px-3 py-1.5 text-left font-semibold">
                <span className="sticky left-3">{group ?? t("No group")} ({sorted.filter((r) => r.group === group).length})</span>
              </th></tr>
            )}
            {sorted.filter((r) => r.group === group).map((r) => (
              <tr key={r.id} onClick={() => onPick(r.id)} className={`group cursor-pointer border-t border-line/60 ${r.id === current ? "bg-selected" : "hover:bg-raised"}`}>
                {keys.map((k) => (
                  <td key={k} className={`px-3 py-1.5 tabular-nums ${isNumber(k) ? "text-right" : ""}
                    ${k === "change" ? changeColor(r.cells.change as number | null) : ""}
                    ${k === "name" ? "max-w-60 truncate" : ""}
                    ${k === "symbol" ? `sticky left-0 font-medium ${r.id === current ? "bg-selected" : "bg-panel group-hover:bg-raised"}` : ""}`}>
                    {k === "symbol"
                      ? <span className="flex items-center justify-between gap-2"><button type="button" className="flex items-center gap-2 hover:underline" onClick={(e) => { e.stopPropagation(); onPick(r.id); }}>{!r.id.includes("/") && <Logo symbol={r.id} size={22} />}{r.id}</button>
                        {r.isCompany && onNumbers && <button type="button" aria-label={`${t("Fundamentals")}: ${r.id}`} title={t("Fundamentals")} className="-my-1 rounded p-1 text-muted hover:text-ink" onClick={(e) => { e.stopPropagation(); onNumbers(r.id); }}><Icon name="ledger" size={16} /></button>}</span>
                      : hideNumbers && !KEYS.includes(k) && typeof r.cells[k] === "number" ? "•••" : show(k, r.cells[k])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
