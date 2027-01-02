"use client";

import { capital, t, Text } from "@/lib/language";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { Instrument, onlyCountry } from "@/lib/api";
import { formatPrice, perUnit } from "@/lib/format";
import { formatLens, Lens, lensColor, lensName, shortLensName, Stat } from "@/lib/market";
import { OwnScript } from "@/lib/own";
import { newId } from "@/lib/script";
import Logo from "./Logo";
import Mistake from "./Mistake";
import { Icon, IconButton, inputClass, Menu, MenuItem } from "./ui";

export interface WatchlistData { id: string; name: string; symbols: string[] }
/** A list that the app fills in */
export interface AutomaticList extends WatchlistData {
  /** What a script of the user finds. Runs only when the list is open. */
  script?: OwnScript;
  state?: "waiting" | "loading" | "ready";
  error?: Error;
}
export const scriptList = (s: OwnScript) => `script:${s.id}`;

const BUILT_IN: { id: string; name: Text; test: (i: Instrument) => boolean }[] = [
  { id: "all", name: "All companies", test: (i) => i.kind === "stock" },
  { id: "si", name: "Slovenia", test: (i) => i.kind === "stock" && i.country === "Slovenia" },
  { id: "hr", name: "Croatia", test: (i) => i.kind === "stock" && i.country === "Croatia" },
  { id: "indexes", name: "Indexes", test: (i) => i.kind === "index" },
  { id: "metals", name: "Gold and silver", test: (i) => i.kind === "metal" },
];

export const COUNTRY_LISTS = ["si", "hr"];
/** Without any company */
export const OTHER_LISTS = ["indexes", "metals"];

/** Lists that the app fills in: what is owned, and the companies found by the last script */
export const HOLDINGS = "holdings";
export const MATCHES = "matches";

export const listSymbols = (id: string, lists: WatchlistData[], instruments: Instrument[], automatic: WatchlistData[]): string[] => {
  const own = [...automatic, ...lists].find((l) => l.id === id);
  return own?.symbols ?? instruments.filter((BUILT_IN.find((l) => l.id === id) ?? BUILT_IN[0]).test).map((i) => i.symbol);
};
export const listName = (id: string, lists: WatchlistData[], automatic: WatchlistData[]) =>
  [...automatic, ...lists].find((l) => l.id === id)?.name ?? t((BUILT_IN.find((l) => l.id === id) ?? BUILT_IN[0]).name);

/** Of a column with numbers */
const WIDTH = "w-15";

/** The past year in a few pixels */
function Spark({ values, narrow }: { values: number[]; /** Columns need its place, unless the list is wide */ narrow: boolean }) {
  const hidden = narrow ? "@max-[27rem]:hidden" : "@max-[17rem]:hidden";
  if (values.length < 2) return <span className={`w-14 ${narrow ? hidden : ""}`} />;
  const low = Math.min(...values);
  const size = Math.max(...values) - low || 1;
  const points = values.map((v, i) => `${((i / (values.length - 1)) * 54 + 1).toFixed(1)},${(21 - ((v - low) / size) * 18).toFixed(1)}`).join(" ");
  return (
    <svg width={56} height={24} aria-hidden className={`shrink-0 ${hidden}`}>
      <polyline points={points} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={values[values.length - 1] >= values[0] ? "stroke-up" : "stroke-down"} />
    </svg>
  );
}

type Order = "best" | "worst" | "name" | "script";
const orderNames = (lens: Lens): Record<Order, Text> =>
  lens.lowFirst ? { best: "Lowest first", worst: "Highest first", name: "A to Z", script: "As in the script" } : { best: "Highest first", worst: "Lowest first", name: "A to Z", script: "As in the script" };

export interface ListTools {
  instruments: Instrument[];
  lists: WatchlistData[];
  automatic: AutomaticList[];
  active: string;
  onActive: (id: string) => void;
  onLists: (lists: WatchlistData[]) => void;
  onAdd: () => void;
  /** Chooses a script that fills a list */
  onFill: () => void;
  onOpenScript: (script: OwnScript) => void;
  onRemoveScript: (script: OwnScript) => void;
}

/** The name of the open list, and everything that can be done with lists. `children` stand on the right. */
export function ListHead({ instruments, lists, automatic, active, children, onActive, onLists, onAdd, onFill, onOpenScript, onRemoveScript, companies }: ListTools & { children?: ReactNode; /** Without the lists of indexes and metals */ companies?: boolean }) {
  const filled = automatic.find((l) => l.id === active && l.script);
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  // with a single country, its list would be the same as all companies
  const builtIn = BUILT_IN.filter((l) => !(companies && OTHER_LISTS.includes(l.id)) && (!onlyCountry(instruments) || !COUNTRY_LISTS.includes(l.id))).map((l) => ({ id: l.id, name: t(l.name) }));
  const own = lists.find((l) => l.id === active);
  const name = listName(active, lists, automatic);

  const saveName = () => {
    const name = naming?.name.trim();
    if (!naming || !name) return;
    if (naming.id) onLists(lists.map((l) => (l.id === naming.id ? { ...l, name } : l)));
    else {
      const id = newId();
      onLists([...lists, { id, name, symbols: [] }]);
      onActive(id);
    }
    setNaming(null);
  };

  return (
    <>
      <div className="flex h-12 shrink-0 items-center justify-between px-3 max-md:h-11 max-md:px-2">
        <Menu label={t("Choose a list")} plain button={<span className="flex items-center gap-1 word border-b-2 border-ink/35 font-display text-lg group-hover:border-accent"><span className="max-w-40 truncate">{name}</span><Icon name="down" size={16} /></span>}>
          {(close) => (
            <>
              {automatic.map((l) => <MenuItem key={l.id} active={l.id === active} onClick={() => { onActive(l.id); setDeleting(false); close(); }}>{l.name}{(!l.state || l.state === "ready") && !l.error ? ` (${l.symbols.length})` : ""}</MenuItem>)}
              {[...builtIn, ...lists].map((l, i) => (
                <div key={l.id} className={i === builtIn.length ? "border-t border-line" : ""}>
                  <MenuItem active={l.name === name} onClick={() => { onActive(l.id); setDeleting(false); close(); }}>{l.name}</MenuItem>
                </div>
              ))}
              <div className="border-t border-line">
                <MenuItem onClick={() => { setNaming({ id: null, name: "" }); close(); }}><Icon name="plus" size={16} />{t("New list")}</MenuItem>
                <MenuItem onClick={() => { onFill(); close(); }}><Icon name="code" size={16} />{t("A list that fills itself")}</MenuItem>
                {filled && <MenuItem onClick={() => { onOpenScript(filled.script!); close(); }}><Icon name="pencil" size={16} />{t("Open the script")}</MenuItem>}
                {filled && <MenuItem onClick={() => { onRemoveScript(filled.script!); close(); }}><Icon name="close" size={16} />{t("Remove the list {name}", { name: filled.name })}</MenuItem>}
                {own && <MenuItem onClick={() => { setNaming({ id: own.id, name: own.name }); close(); }}><Icon name="pencil" size={16} />{t("Rename {name}", { name: own.name })}</MenuItem>}
                {own && <MenuItem onClick={() => { setDeleting(true); close(); }}><Icon name="trash" size={16} />{t("Delete {name}", { name: own.name })}</MenuItem>}
              </div>
            </>
          )}
        </Menu>
        <div className="flex min-w-0 items-center">
        {own && <IconButton icon="plus" label={t("Add a symbol to {name}", { name: own.name })} onClick={onAdd} />}
        {children}
        </div>
      </div>

      {naming && (
        <form className="flex gap-1.5 px-3 pb-2 max-md:px-2" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
          <input autoFocus className={inputClass} placeholder={t("List name")} aria-label={t("List name")} value={naming.name} maxLength={40}
            onChange={(e) => setNaming({ ...naming, name: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setNaming(null)} />
          <IconButton icon="check" label={t("Save name")} type="submit" disabled={!naming.name.trim()} />
          <IconButton icon="close" label={t("Cancel")} onClick={() => setNaming(null)} />
        </form>
      )}
      {deleting && own && (
        <div className="flex items-center gap-1 px-3 pb-2 max-md:px-2 text-sm">
          <span className="flex-1">{t("Delete {name}", { name: own.name })}?</span>
          <button type="button" className="h-9 rounded px-3 font-semibold text-down hover:bg-raised"
            onClick={() => { onLists(lists.filter((l) => l.id !== own.id)); onActive("all"); setDeleting(false); }}>{t("Delete")}</button>
          <button type="button" className="h-9 rounded px-3 hover:bg-raised" onClick={() => setDeleting(false)}>{t("Keep")}</button>
        </div>
      )}
    </>
  );
}

export default function Watchlist({ instruments, lists, automatic, active, current, lenses, columns, values, stats, onActive, onLists, onPick, onAdd, onColumns, onFill, onOpenScript, onRemoveScript }: ListTools & {
  current: string;
  /** What to show about every item, and whether the user chose that for the lists */
  lenses: Lens[];
  columns: boolean;
  /** By the id of the lens */
  values: Map<string, Map<string, number>>;
  stats: Map<string, Stat>;
  onPick: (symbol: string) => void;
  onColumns: () => void;
}) {
  const filled = automatic.find((l) => l.id === active && l.script);
  const usual: Order = filled ? "script" : "best";
  const [chosen, setChosen] = useState<Order | null>(null);
  const [by, setBy] = useState<string | null>(null);
  const order = chosen === "script" && !filled ? "best" : chosen ?? usual;
  const lens = lenses.find((l) => l.id === by) ?? lenses[0];
  const short = lenses.length > 1;
  // another list starts in its own order
  useEffect(() => setChosen((o) => (o === "name" ? o : null)), [active]);
  const [query, setQuery] = useState("");

  const own = lists.find((l) => l.id === active);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const bySymbol = new Map(instruments.map((i) => [i.symbol, i]));
    const found = listSymbols(active, lists, instruments, automatic)
      .flatMap((s) => bySymbol.get(s) ?? [])
      .filter((i) => !q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q));
    if (order === "script") return found;
    if (order === "name") return found.sort((a, b) => a.name.localeCompare(b.name));
    // companies without a value go last either way
    const highFirst = (order === "best") !== !!lens.lowFirst;
    const missing = highFirst ? -Infinity : Infinity;
    const value = (i: Instrument) => values.get(lens.id)?.get(i.symbol) ?? missing;
    return found.sort((a, b) => (value(a) === value(b) ? 0 : highFirst ? value(b) - value(a) : value(a) - value(b)));
  }, [instruments, active, lists, automatic, order, query, values, lens]);

  return (
    <div className="surface flex min-h-0 flex-1 flex-col">
      <ListHead instruments={instruments} lists={lists} automatic={automatic} active={active} onActive={onActive} onLists={onLists} onAdd={onAdd} onFill={onFill} onOpenScript={onOpenScript} onRemoveScript={onRemoveScript}>
        <Menu label={t("Order of the list")} align="right" button={<Icon name="sort" />}>
          {(close) => (
            <>
              {([...(filled ? ["script"] as const : []), "best", "worst", "name"] as const).map((o) => <MenuItem key={o} active={o === order} onClick={() => { setChosen(o); close(); }}>{t(orderNames(lens)[o])}</MenuItem>)}
              <div className="mt-1 border-t border-line pt-1"><MenuItem onClick={() => { onColumns(); close(); }}><Icon name="table" size={16} />{t("Choose columns…")}</MenuItem></div>
            </>
          )}
        </Menu>
      </ListHead>

      <div className="px-3 pb-2 max-md:px-2">
        <input className={inputClass} placeholder={t("Filter this list")} aria-label={t("Filter this list")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {columns && (
        <div role="group" aria-label={t("Order of the list")} className="flex items-end justify-end gap-2.5 border-b border-line pb-1 pl-3 pr-3.5 text-xs text-muted">
          {lenses.map((l) => {
            const sorted = l === lens && (order === "best" || order === "worst");
            return (
              <button key={l.id} type="button" title={capital(lensName(l))} aria-pressed={sorted} onClick={() => { setBy(l.id); setChosen(sorted && order === "best" ? "worst" : "best"); }}
                className={`line-clamp-2 [overflow-wrap:anywhere] text-right leading-tight hover:text-ink ${WIDTH} ${sorted ? "font-semibold text-ink" : ""} ${own ? "last:mr-8" : ""}`}>
                {capital(shortLensName(l))}{sorted ? ((order === "best") !== !!l.lowFirst ? " ↓" : " ↑") : ""}
              </button>
            );
          })}
        </div>
      )}
      <div className="@container min-h-0 flex-1 overflow-y-auto px-1.5">
        {rows.map((i) => (
          <div key={i.symbol} className={`row flex items-center rounded-lg ${i.symbol === current ? "bg-selected" : "hover:bg-ink/5"}`}>
            <button type="button" onClick={() => onPick(i.symbol)} aria-current={i.symbol === current || undefined} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left text-sm">
              <Logo symbol={i.symbol} size={30} />
              <span className="min-w-0 flex-1">
                {/* many columns leave room only for the symbol */}
                {short && <span title={i.name} className="block truncate font-medium @min-[27rem]:hidden">{i.kind === "metal" ? i.name : i.symbol}</span>}
                <span className={`block truncate font-medium ${short ? "@max-[27rem]:hidden" : ""}`}>{i.name}</span>
                <span className="block truncate text-xs tabular-nums text-muted">{i.kind !== "metal" && <span className={short ? "@max-[27rem]:hidden" : ""}>{i.symbol} </span>}{i.price === null ? "" : formatPrice(i.price)}{perUnit(i.symbol)}</span>
              </span>
              <Spark values={stats.get(i.symbol)?.spark ?? []} narrow={short} />
              {lenses.map((l) => {
                const value = values.get(l.id)?.get(i.symbol);
                return <span key={l.id} className={`shrink-0 text-right tabular-nums ${WIDTH} ${lensColor(value, l)}`}>{formatLens(value, l)}</span>;
              })}
            </button>
            {own && (
              <button type="button" aria-label={t("Remove {symbol} from {name}", { symbol: i.symbol, name: own.name })} title={t("Remove from list")}
                className="mr-1 flex h-8 w-7 items-center justify-center rounded text-muted hover:text-ink"
                onClick={() => onLists(lists.map((l) => (l.id === own.id ? { ...l, symbols: l.symbols.filter((s) => s !== i.symbol) } : l)))}>
                <Icon name="close" size={14} />
              </button>
            )}
          </div>
        ))}
        {rows.length === 0 && (
          <div className="px-4 py-8 text-center text-sm text-muted">
            {own && own.symbols.length === 0
              ? <button type="button" className="text-accent hover:underline" onClick={onAdd}>{t("Add the first symbol")}</button>
              : filled?.error ? <div className="text-left text-ink"><Mistake error={filled.error} /></div>
              : filled && filled.state !== "ready" ? t("Calculating…")
              : filled && !query ? t("Nothing matches the conditions of this script.")
              : t("Nothing matches the filter.")}
          </div>
        )}
      </div>
    </div>
  );
}
