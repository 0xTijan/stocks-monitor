"use client";

import { FormEvent, Fragment, useEffect, useRef, useState } from "react";
import { deleteNumber, saveNumber } from "@/lib/api";
import { typed } from "@/lib/format";
import { Group, Moment, Row, Scale, show, usual } from "@/lib/fundamentals";
import { t } from "@/lib/language";
import { parseNumber } from "@/lib/portfolio";
import { Button, Icon, inputClass, PrimaryButton } from "../terminal/ui";
import Bars from "./Bars";

const MOST_BARS = 12;
const columnName = (m: Moment) => (m.year === "today" ? t("Today") : String(m.year));
/** On a phone only the year fits below a bar */
export const toBars = (columns: Moment[], row: Row) =>
  columns.slice(0, MOST_BARS).reverse().map((m) => ({ label: m.year === "today" ? t("Today") : columns.length > 8 ? `’${String(m.year).slice(2)}` : String(m.year), value: row.of(m) }));

/** A table of numbers over the years. The chosen row is explained and drawn above it. */
export default function NumbersTable({ isin, groups, columns, scale, sources = {}, picked, onPick, editing, onChanged, withUsual }: {
  /** Shows what is usual for this company */ withUsual?: boolean;
  isin: string; groups: Group[]; columns: Moment[]; scale: Scale;
  /** Links to the reports, by year */ sources?: Record<string, string | null>;
  picked: string | null; onPick: (key: string) => void;
  editing?: boolean; /** Loads the numbers again */ onChanged?: () => Promise<void>;
}) {
  const [cell, setCell] = useState<{ row: Row; at: Moment } | null>(null);
  const form = useRef<HTMLDivElement>(null);
  const rows = groups.flatMap((g) => g.rows);
  const row = rows.find((r) => r.key === picked) ?? rows[0];
  useEffect(() => { if (!editing) setCell(null); }, [editing]);
  useEffect(() => { if (cell) form.current?.scrollIntoView({ block: "nearest" }); }, [cell]);
  if (!row) return null;
  const past = withUsual && row.unit !== "money" ? usual(columns.filter((c) => c.year !== "today"), row.of) : null;
  // where most numbers are of another kind, the few sums of money say their unit themselves
  const inMoney = rows[0].unit === "money";
  const hasTyped = columns.some((c) => rows.some((r) => r.main && c.typed.includes(r.main)));

  return (
    <>
      <div ref={form} className="mb-3">
        {editing && cell ? (
          <NumberForm key={`${cell.row.key} ${cell.at.year}`} isin={isin} row={cell.row} at={cell.at} scale={scale} onClose={() => setCell(null)} onSaved={async () => { await onChanged?.(); setCell(null); }} />
        ) : (
          <div className="grid gap-x-8 gap-y-3 @2xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div>
              <h3 className="font-display text-base font-semibold">{t(row.label)}</h3>
              <p className="mt-1 text-muted">{editing ? t("Choose a number in the table to correct it.") : t(row.about)}</p>
              {past && !editing && <p className="mt-2 flex items-center gap-2"><span aria-hidden className="w-5 border-t border-dashed border-ink/70" />{t("Usually {n}, the middle of {years} years", { n: show(past.value, row.unit, scale, true), years: past.years })}</p>}
            </div>
            <Bars bars={toBars(columns, row)} format={(v) => show(v, row.unit, scale, true)} label={t(row.label)} usual={past?.value} />
          </div>
        )}
      </div>
      <div className="overflow-x-auto max-md:-mx-3">
        <table className="w-full whitespace-nowrap text-right tabular-nums">
          <thead>
            <tr className="text-xs text-muted">
              <th scope="col" className="sticky left-0 z-10 bg-(--solid-panel) py-2 pl-3 pr-3 text-left font-normal">{inMoney ? t(scale.name) : <span className="sr-only">{t("Number")}</span>}</th>
              {columns.map((c) => {
                const source = sources[c.year];
                return (
                  <th key={c.year} scope="col" className={`px-3 py-2 ${c.year === "today" ? "font-semibold text-ink" : "font-normal"}`}>
                    {source ? <a href={source} target="_blank" rel="noopener noreferrer" title={t("The report of {year}", { year: c.year })} className="text-accent underline">{c.year}</a> : columnName(c)}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Fragment key={g.title}>
                <tr><th scope="colgroup" colSpan={columns.length + 1} className="pb-1 pl-3 pt-4 text-left font-display font-semibold"><span className="sticky left-3">{t(g.title)}</span></th></tr>
                {g.rows.map((r) => (
                  <tr key={r.key} onClick={() => { if (!editing) onPick(r.key); }} className={`group border-t border-line/60 ${editing ? "" : "cursor-pointer"}`}>
                    <th scope="row" className={`sticky left-0 z-10 max-w-[46vw] bg-(--solid-panel) p-0 text-left ${r === row && !editing ? "font-semibold" : "font-normal"}`}>
                      <button type="button" aria-pressed={r === row} disabled={editing} onClick={() => onPick(r.key)}
                        className={`block w-full truncate rounded-none! border-l-2 py-2 pl-2.5 pr-3 text-left ${r === row && !editing ? "border-accent" : "border-transparent group-hover:border-line"}`}>{t(r.label)}{!inMoney && r.unit === "money" && <span className="text-muted"> ({t(scale.name)})</span>}</button>
                    </th>
                    {columns.map((c) => {
                      const value = r.of(c);
                      const text = show(value, r.unit, scale);
                      const isTyped = !!r.main && c.typed.includes(r.main);
                      const mark = isTyped && <span className="text-accent" title={t("Typed in")}>*</span>;
                      return (
                        <td key={c.year} className={`px-3 ${text.startsWith("−") && !r.neutral ? "text-down" : ""} ${c.year === "today" || (r === row && !editing) ? "font-semibold" : ""}`}>
                          {editing && r.main
                            ? <button type="button" aria-label={`${t("Correct")}: ${t(r.label)}, ${c.year}`} onClick={() => setCell({ row: r, at: c })}
                                className={`-mx-1.5 rounded border border-dashed px-1.5 py-0.5 ${cell?.row === r && cell.at.year === c.year ? "border-accent bg-selected" : "border-line hover:bg-raised"}`}>{text}{mark}</button>
                            : <>{text}{mark}</>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {hasTyped && <p className="mt-2 text-xs text-muted">* {t("You typed this in. The app will not change it.")}</p>}
    </>
  );
}

function NumberForm({ isin, row, at, scale, onSaved, onClose }: { isin: string; row: Row; at: Moment; scale: Scale; onSaved: () => Promise<void>; onClose: () => void }) {
  const [text, setText] = useState(typed((() => { const v = row.of(at); return v === null ? null : Number((v / scale.of).toFixed(6)); })()));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = row.main!;
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try { await action(); await onSaved(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); setBusy(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const size = parseNumber(text.replace(/^\s*[-−]/, ""));
    if (size === null) return setError(t("Enter a number. A loss has a minus."));
    run(() => saveNumber(isin, at.year as number, name, (/^\s*[-−]/.test(text) ? -size : size) * scale.of));
  };
  return (
    <form onSubmit={submit} className="rounded-xl border border-line p-3">
      <label className="block max-w-xs">
        <span className="mb-1 block font-medium">{t(row.label)}, {at.year} <span className="font-normal text-muted">({t(scale.name)})</span></span>
        <input autoFocus className={`${inputClass} tabular-nums`} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="mt-1 text-xs text-muted">{t(row.about)}</p>
      {error && <p role="alert" className="mt-2 text-down">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <PrimaryButton type="submit" disabled={busy}>{t("Save")}</PrimaryButton>
        {at.typed.includes(name) && <Button className="border border-line" disabled={busy} onClick={() => run(() => deleteNumber(isin, at.year as number, name))}><Icon name="history" size={16} />{t("Back to the number of the report")}</Button>}
        <Button onClick={onClose}>{t("Cancel")}</Button>
      </div>
    </form>
  );
}
