"use client";

import { useEffect, useMemo, useState } from "react";
import { Instrument, loadAllFundamentals } from "@/lib/api";
import { Column, COLUMNS, columnsOf, Company, isDown, shortColumn, sorted, START_COLUMNS, TableSort } from "@/lib/companyTable";
import { changeColor } from "@/lib/format";
import { Loaded, numbersOf } from "@/lib/fundamentals";
import { t } from "@/lib/language";
import Logo from "../terminal/Logo";
import { Button, Dialog, Icon, IconButton, inputClass, Menu, MenuItem } from "../terminal/ui";
import { ListHead, listSymbols, ListTools } from "../terminal/Watchlist";

/** On a phone, next to the name */
const ON_PHONE = 3;

function Value({ column, company }: { column: Column; company: Company }) {
  const value = column.of(company);
  if (value === null) return <span className="text-muted">–</span>;
  const text = column.write(value, company);
  if (column.id === "score") {
    return (
      <span className="inline-flex items-center justify-end gap-2">
        <span aria-hidden className="h-1.5 w-12 overflow-hidden rounded-full bg-line max-md:hidden"><span className="block h-full rounded-full bg-accent" style={{ width: `${value}%` }} /></span>
        <span className="min-w-10">{text}</span>
      </span>
    );
  }
  return <span className={column.signed ? changeColor(value) : ""}>{text}</span>;
}

/** All companies with the numbers of their business: the start page of the fundamentals focus */
export default function CompanyTable({ columns: ids, sort, current, refresh, isPhone, onColumns, onSort, onOpen, ...tools }: ListTools & {
  /** Ids of the chosen columns */ columns: string[]; sort: TableSort; /** The company that was opened last */ current: string; refresh: number; isPhone: boolean;
  onColumns: (ids: string[]) => void; onSort: (sort: TableSort) => void; onOpen: (symbol: string) => void;
}) {
  const { instruments, lists, automatic, active, onLists } = tools;
  const [loaded, setLoaded] = useState<Record<string, Loaded> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    let isActive = true;
    loadAllFundamentals().then((all) => { if (isActive) { setLoaded(all); setFailed(false); } }, () => { if (isActive) setFailed(true); });
    return () => { isActive = false; };
  }, [refresh, attempt]);

  const companies = useMemo(() => instruments.filter((i) => i.kind === "stock")
    .map((instrument): Company => ({ instrument, numbers: loaded?.[instrument.isin] ? numbersOf(instrument, loaded[instrument.isin]) : null })), [instruments, loaded]);
  const own = lists.find((l) => l.id === active);
  const filled = automatic.find((l) => l.id === active && l.script);
  const inList = useMemo(() => {
    const symbols = new Set(listSymbols(active, lists, instruments, automatic));
    return companies.filter((c) => symbols.has(c.instrument.symbol));
  }, [companies, active, lists, instruments, automatic]);
  const q = query.trim().toLowerCase();
  const rows = useMemo(() => sorted(inList.filter(({ instrument: i }) => !q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q)), sort), [inList, q, sort]);

  const columns = columnsOf(ids);
  const by = columns.find((c) => c.id === sort.by);
  // a phone shows what the list is ordered by, and the first others
  const few = [...(by && by.id !== "price" ? [by] : []), ...columns.filter((c) => c !== by && c.id !== "price")].slice(0, ON_PHONE);
  const order = (id: string) => onSort({ by: id, best: sort.by === id ? !sort.best : true });
  const arrow = (c: Column) => (c === by ? (isDown(c, sort.best) ? " ↓" : " ↑") : "");

  const remove = (symbol: string) => own && (
    <IconButton icon="close" size={14} label={t("Remove {symbol} from {name}", { symbol, name: own.name })}
      onClick={(e) => { e.stopPropagation(); onLists(lists.map((l) => (l.id === own.id ? { ...l, symbols: l.symbols.filter((s) => s !== symbol) } : l))); }} />
  );

  return (
    <section aria-label={t("Companies")} className="flex min-h-0 flex-1 flex-col">
      <ListHead {...tools} companies>
        {!isPhone && <input className={`${inputClass} w-44! lg:w-60!`} placeholder={t("Filter this list")} aria-label={t("Filter this list")} value={query} onChange={(e) => setQuery(e.target.value)} />}
        {isPhone && (
          <Menu label={t("Order of the list")} align="right" button={<Icon name="sort" />}>
            {(close) => (
              <>
                <MenuItem active={sort.by === "name"} onClick={() => { order("name"); close(); }}>{t("Name")}{sort.by === "name" ? (sort.best ? " ↑" : " ↓") : ""}</MenuItem>
                {columns.map((c) => <MenuItem key={c.id} active={c === by} onClick={() => { order(c.id); close(); }}>{t(c.name)}{arrow(c)}</MenuItem>)}
              </>
            )}
          </Menu>
        )}
        <Button title={t("Choose columns…")} aria-label={t("Choose columns…")} onClick={() => setChoosing(true)}><Icon name="table" /><span className="hidden lg:block">{t("Columns")}</span></Button>
      </ListHead>
      {isPhone && <div className="px-2 pb-2"><input className={inputClass} placeholder={t("Filter this list")} aria-label={t("Filter this list")} value={query} onChange={(e) => setQuery(e.target.value)} /></div>}
      {failed && !loaded && (
        <div role="alert" className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg border border-down/50 bg-down/10 px-3 py-1.5 text-sm">
          {t("The numbers could not be loaded. Is the app still running?")}<Button onClick={() => setAttempt((n) => n + 1)}>{t("Try again")}</Button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto" aria-busy={!loaded && !failed}>
        {isPhone ? (
          <ul className="px-1.5 pb-2">
            {rows.map((c) => {
              const i = c.instrument;
              return (
                <li key={i.symbol} className={`row flex items-center rounded-lg ${i.symbol === current ? "bg-selected" : ""}`}>
                  <button type="button" onClick={() => onOpen(i.symbol)} className="flex min-w-0 flex-1 items-center gap-2 px-1.5 py-2 text-left text-sm">
                    <Logo symbol={i.symbol} size={30} />
                    <span className="min-w-0 flex-1"><span className="block truncate font-medium">{i.name}</span><Value column={COLUMNS[0]} company={c} /></span>
                    {few.map((x) => (
                      <span key={x.id} className="w-17 shrink-0 text-right tabular-nums">
                        <span className={`line-clamp-2 text-[0.6875rem] leading-tight [overflow-wrap:anywhere] ${x === by ? "font-semibold text-ink" : "text-muted"}`}>{shortColumn(x)}</span>
                        <Value column={x} company={c} />
                      </span>
                    ))}
                  </button>
                  {remove(i.symbol)}
                </li>
              );
            })}
          </ul>
        ) : (
          <table className="companies w-full border-separate border-spacing-0 text-sm">
            <thead className="text-xs text-muted">
              <tr>
                {[null, ...columns].map((c) => {
                  const isBy = c ? c === by : sort.by === "name";
                  const down = c ? isDown(c, sort.best) : !sort.best;
                  return (
                    <th key={c?.id ?? "name"} scope="col" aria-sort={isBy ? (down ? "descending" : "ascending") : undefined}
                      className={`sticky top-0 border-b border-line bg-panel p-0 font-normal ${c ? "z-10 text-right" : "left-0 z-20 text-left"}`}>
                      <button type="button" title={c?.about ? t(c.about) : undefined} onClick={() => order(c?.id ?? "name")}
                        className={`min-h-10 w-full px-3 py-1 leading-tight hover:text-ink ${c ? "text-right" : "pl-4 text-left"} ${isBy ? "font-semibold text-ink" : ""}`}>
                        {c ? shortColumn(c) : t("Company")}{isBy ? (down ? " ↓" : " ↑") : ""}
                      </button>
                    </th>
                  );
                })}
                {own && <th className="sticky top-0 z-10 w-10 border-b border-line bg-panel"><span className="sr-only">{t("Remove from list")}</span></th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const i = c.instrument;
                const isCurrent = i.symbol === current;
                return (
                  <tr key={i.symbol} onClick={() => onOpen(i.symbol)} className={`group cursor-pointer ${isCurrent ? "bg-selected" : "hover:bg-raised"}`}>
                    <th scope="row" className={`sticky left-0 border-b border-line/60 py-1.5 pl-4 pr-3 text-left font-medium ${isCurrent ? "bg-selected" : "bg-panel group-hover:bg-raised"}`}>
                      <button type="button" className="flex w-full items-center gap-2.5 text-left" onClick={(e) => { e.stopPropagation(); onOpen(i.symbol); }}>
                        <Logo symbol={i.symbol} size={28} />
                        <span className="min-w-0"><span className="block max-w-52 truncate group-hover:underline">{i.name}</span><span className="block text-xs font-normal text-muted">{i.symbol}</span></span>
                      </button>
                    </th>
                    {columns.map((x) => <td key={x.id} className={`whitespace-nowrap border-b border-line/60 px-3 py-1.5 text-right tabular-nums ${x === by ? "font-medium" : ""}`}><Value column={x} company={c} /></td>)}
                    {own && <td className="border-b border-line/60 pr-1">{remove(i.symbol)}</td>}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {rows.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted">
            {own && own.symbols.length === 0 ? <button type="button" className="text-accent hover:underline" onClick={tools.onAdd}>{t("Add the first symbol")}</button>
              : filled?.error ? filled.error.message
              : filled && filled.state !== "ready" ? t("Calculating…")
              : inList.length === 0 ? t("There are no companies in this list.") : t("Nothing matches the filter.")}
          </p>
        )}
      </div>

      {choosing && (
        <Dialog title={t("Columns of the table")} onClose={() => setChoosing(false)}>
          <div className="min-h-0 overflow-y-auto p-4 text-sm">
            {[...new Set(COLUMNS.map((c) => c.part))].map((part) => (
              <fieldset key={part} className="mb-3">
                <legend className="pb-1 text-xs font-semibold text-muted">{t(part)}</legend>
                {COLUMNS.filter((c) => c.part === part).map((c) => (
                  <label key={c.id} title={c.about ? t(c.about) : undefined} className="flex min-h-9 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-ink/5">
                    <input type="checkbox" className="size-4 accent-accent" checked={ids.includes(c.id)} disabled={ids.length === 1 && ids.includes(c.id)}
                      onChange={() => onColumns(ids.includes(c.id) ? ids.filter((x) => x !== c.id) : [...ids, c.id])} />
                    {t(c.name)}
                  </label>
                ))}
              </fieldset>
            ))}
            <Button className="border border-line" onClick={() => onColumns(START_COLUMNS)}>{t("Back to the usual columns")}</Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
