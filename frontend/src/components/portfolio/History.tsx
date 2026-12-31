"use client";

import { getLanguage, t } from "@/lib/language";
import { useState } from "react";
import { formatDate, formatOwned, formatPrice, formatShares } from "@/lib/format";
import { getMetalUnit, unitsIn } from "@/lib/metals";
import { Entry, EntryType, Portfolio, Split } from "@/lib/portfolio";
import Logo from "../terminal/Logo";
import { Button, IconButton, Menu, MenuItem, Icon } from "../terminal/ui";
import { TYPE_NAMES } from "./EntryDialog";
import { Money } from "./Holdings";
import { Section } from "./Insights";

const FIRST = 25;
/** "3 × 180.00", with gold and silver in the unit they were typed in */
const trade = (e: Entry) => {
  const unit = e.unit ?? getMetalUnit(), factor = unitsIn(getMetalUnit(), unit);
  return `${formatOwned(e.symbol, Number((e.shares! * factor).toFixed(6)), unit)} × ${formatPrice(e.price! / factor)}`;
};
const total = (e: Entry) => (e.type === "buy" ? -(e.shares! * e.price! + e.fees) : e.type === "sell" ? e.shares! * e.price! - e.fees
  : e.type === "split" ? null : ["withdrawal", "fee"].includes(e.type) ? -e.amount! : e.amount! - e.fees);

function download(entries: Entry[], portfolios: Portfolio[]) {
  // Excel in Slovenian expects commas in numbers, and semicolons between columns
  const slovenian = getLanguage() === "sl";
  const quote = (v: string | number | null) => (typeof v === "string" ? `"${v.replaceAll('"', '""')}"` : v === null ? "" : slovenian ? String(v).replace(".", ",") : v);
  // a weight typed in the other unit has endless decimals
  const tidy = (v: number | null) => v === null ? null : Number(v.toFixed(6));
  const rows = [(["Date", "Type", "Portfolio", "Symbol", "Shares", "Price", "Amount", "Fees", "Note"] as const).map((x) => t(x)),
    ...entries.map((e) => [e.date, t(TYPE_NAMES[e.type]), portfolios.find((p) => p.id === e.portfolio)?.name ?? "", e.symbol, tidy(e.shares), tidy(e.price), e.amount, e.fees, e.note])];
  const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(quote).join(slovenian ? ";" : ",")).join("\n")}`], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "portfolio.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Everything that was typed in, newest first, with the splits that the app found */
export default function History({ entries, splits, portfolios, nameOf, money, onEdit, onDelete }: {
  entries: Entry[]; splits: Split[]; portfolios: Portfolio[]; nameOf: (s: string) => string; money: Money; onEdit: (e: Entry) => void; onDelete: (e: Entry) => void;
}) {
  const [type, setType] = useState<EntryType | null>(null);
  const [all, setAll] = useState(false);
  const several = new Set(entries.map((e) => e.portfolio)).size > 1;
  const rows: { date: string; entry?: Entry; split?: Split }[] = [
    ...entries.filter((e) => !type || e.type === type).map((entry) => ({ date: entry.date, entry })),
    ...splits.filter(() => !type || type === "split").map((split) => ({ date: split.date, split })),
  ].sort((a, b) => b.date.localeCompare(a.date) || ("entry" in b && "entry" in a ? b.entry!.id - a.entry!.id : 0));
  const present = [...new Set<EntryType>([...entries.map((e) => e.type), ...(splits.length ? ["split" as const] : [])])];

  return (
    <Section title={t("History")} actions={(
      <div className="flex">
        <Menu label={t("Show only")} align="right" button={<>{t(type ? TYPE_NAMES[type] : "Everything")}<Icon name="down" size={16} /></>}>
          {(close) => [null, ...present].map((x) => <MenuItem key={x ?? "all"} active={x === type} onClick={() => { setType(x); close(); }}>{t(x ? TYPE_NAMES[x] : "Everything")}</MenuItem>)}
        </Menu>
        <Button title={t("Save all entries as a file for Excel")} onClick={() => download(entries, portfolios)}><Icon name="download" />{t("Export")}</Button>
      </div>
    )}>
      <ul className="text-sm">
        {(all ? rows : rows.slice(0, FIRST)).map(({ entry: e, split, date }) => {
          if (split) return (
            <li key={`${split.symbol} ${date}`} className="flex items-center gap-3 border-t border-line/60 py-2">
              <Logo symbol={split.symbol} size={28} />
              <span className="min-w-0 flex-1">{t("{type} of {company}", { type: t("Share split"), company: nameOf(split.symbol) })}<span className="block text-xs text-muted">{formatDate(date)}, {t("{n} new shares for each old one", { n: formatShares(split.ratio) })}. {t("Found by the app.")}</span></span>
            </li>
          );
          const value = total(e!);
          const what = `${t(TYPE_NAMES[e!.type])}${e!.symbol ? ` ${nameOf(e!.symbol)}` : ""}`;
          return (
            <li key={e!.id} className="flex items-center gap-3 border-t border-line/60 py-2">
              {e!.symbol ? <Logo symbol={e!.symbol} size={28} /> : <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-raised text-muted ring-1 ring-line">€</span>}
              <span className="min-w-0 flex-1">
                <span className="font-medium">{what}</span>
                <span className="block text-xs text-muted">
                  {formatDate(date)}
                  {e!.price !== null && `, ${trade(e!)}`}
                  {e!.type === "split" && `, ${t("{n} new shares for each old one", { n: formatShares(e!.shares!) })}`}
                  {e!.fees > 0 && `, ${t("fees")} ${money(e!.fees)}`}
                  {several && `, ${portfolios.find((p) => p.id === e!.portfolio)?.name}`}
                  {e!.note && `. ${e!.note}`}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{value !== null && money(value, true)}</span>
              <span className="flex shrink-0">
                <IconButton icon="pencil" size={16} label={`${t("Edit")}: ${what}, ${formatDate(date)}`} onClick={() => onEdit(e!)} />
                <IconButton icon="trash" size={16} label={`${t("Delete")}: ${what}, ${formatDate(date)}`} onClick={() => onDelete(e!)} />
              </span>
            </li>
          );
        })}
      </ul>
      {!all && rows.length > FIRST && <Button className="mt-2 border border-line" onClick={() => setAll(true)}>{t("Show all {n}", { n: rows.length })}</Button>}
    </Section>
  );
}
