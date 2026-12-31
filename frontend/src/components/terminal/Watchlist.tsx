"use client";

import { t, Text } from "@/lib/language";
import { useMemo, useState } from "react";
import { Instrument, onlyCountry } from "@/lib/api";
import { formatPrice, perUnit } from "@/lib/format";
import { formatLens, Lens, lensColor, Stat } from "@/lib/market";
import { newId } from "@/lib/script";
import Logo from "./Logo";
import { Icon, IconButton, inputClass, Menu, MenuItem } from "./ui";

export interface WatchlistData { id: string; name: string; symbols: string[] }

const BUILT_IN: { id: string; name: Text; test: (i: Instrument) => boolean }[] = [
  { id: "all", name: "All companies", test: (i) => i.kind === "stock" },
  { id: "si", name: "Slovenia", test: (i) => i.kind === "stock" && i.country === "Slovenia" },
  { id: "hr", name: "Croatia", test: (i) => i.kind === "stock" && i.country === "Croatia" },
  { id: "indexes", name: "Indexes", test: (i) => i.kind === "index" },
  { id: "metals", name: "Gold and silver", test: (i) => i.kind === "metal" },
];

export const COUNTRY_LISTS = ["si", "hr"];

/** Lists that the app fills in: what is owned, and the companies found by the last script */
export const HOLDINGS = "holdings";
export const MATCHES = "matches";

export const listSymbols = (id: string, lists: WatchlistData[], instruments: Instrument[], automatic: WatchlistData[]): string[] => {
  const own = [...automatic, ...lists].find((l) => l.id === id);
  return own?.symbols ?? instruments.filter((BUILT_IN.find((l) => l.id === id) ?? BUILT_IN[0]).test).map((i) => i.symbol);
};
export const listName = (id: string, lists: WatchlistData[], automatic: WatchlistData[]) =>
  [...automatic, ...lists].find((l) => l.id === id)?.name ?? t((BUILT_IN.find((l) => l.id === id) ?? BUILT_IN[0]).name);

/** The past year in a few pixels */
function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="w-14" />;
  const low = Math.min(...values);
  const size = Math.max(...values) - low || 1;
  const points = values.map((v, i) => `${((i / (values.length - 1)) * 54 + 1).toFixed(1)},${(21 - ((v - low) / size) * 18).toFixed(1)}`).join(" ");
  return (
    <svg width={56} height={24} aria-hidden className="shrink-0 @max-[17rem]:hidden">
      <polyline points={points} fill="none" strokeWidth={1.5} strokeLinejoin="round" className={values[values.length - 1] >= values[0] ? "stroke-up" : "stroke-down"} />
    </svg>
  );
}

type Order = "best" | "worst" | "name";
const orderNames = (lens: Lens): Record<Order, Text> =>
  lens.lowFirst ? { best: "Lowest first", worst: "Highest first", name: "A to Z" } : { best: "Highest first", worst: "Lowest first", name: "A to Z" };

export default function Watchlist({ instruments, lists, automatic, active, current, lens, values, stats, onActive, onLists, onPick, onAdd }: {
  instruments: Instrument[];
  lists: WatchlistData[];
  automatic: WatchlistData[];
  active: string;
  current: string;
  lens: Lens;
  values: Map<string, number>;
  stats: Map<string, Stat>;
  onActive: (id: string) => void;
  onLists: (lists: WatchlistData[]) => void;
  onPick: (symbol: string) => void;
  onAdd: () => void;
}) {
  const [order, setOrder] = useState<Order>("best");
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null);
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState(false);

  // with a single country, its list would be the same as all companies
  const builtIn = BUILT_IN.filter((l) => !onlyCountry(instruments) || !COUNTRY_LISTS.includes(l.id)).map((l) => ({ id: l.id, name: t(l.name) }));
  const own = lists.find((l) => l.id === active);
  const name = listName(active, lists, automatic);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const bySymbol = new Map(instruments.map((i) => [i.symbol, i]));
    const found = listSymbols(active, lists, instruments, automatic)
      .flatMap((s) => bySymbol.get(s) ?? [])
      .filter((i) => !q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q));
    if (order === "name") return found.sort((a, b) => a.name.localeCompare(b.name));
    // companies without a value go last either way
    const highFirst = (order === "best") !== !!lens.lowFirst;
    const missing = highFirst ? -Infinity : Infinity;
    const value = (i: Instrument) => values.get(i.symbol) ?? missing;
    return found.sort((a, b) => (value(a) === value(b) ? 0 : highFirst ? value(b) - value(a) : value(a) - value(b)));
  }, [instruments, active, lists, automatic, order, query, values, lens]);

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
    <div className="surface flex min-h-0 flex-1 flex-col">
      <div className="flex h-12 shrink-0 items-center justify-between px-3 max-md:h-11 max-md:px-2">
        <Menu label={t("Choose a list")} plain button={<span className="flex items-center gap-1 word border-b-2 border-ink/35 font-display text-lg group-hover:border-accent"><span className="max-w-40 truncate">{name}</span><Icon name="down" size={16} /></span>}>
          {(close) => (
            <>
              {automatic.map((l) => <MenuItem key={l.id} active={l.id === active} onClick={() => { onActive(l.id); setDeleting(false); close(); }}>{l.name} ({l.symbols.length})</MenuItem>)}
              {[...builtIn, ...lists].map((l, i) => (
                <div key={l.id} className={i === builtIn.length ? "border-t border-line" : ""}>
                  <MenuItem active={l.name === name} onClick={() => { onActive(l.id); setDeleting(false); close(); }}>{l.name}</MenuItem>
                </div>
              ))}
              <div className="border-t border-line">
                <MenuItem onClick={() => { setNaming({ id: null, name: "" }); close(); }}><Icon name="plus" size={16} />{t("New list")}</MenuItem>
                {own && <MenuItem onClick={() => { setNaming({ id: own.id, name: own.name }); close(); }}><Icon name="pencil" size={16} />{t("Rename {name}", { name: own.name })}</MenuItem>}
                {own && <MenuItem onClick={() => { setDeleting(true); close(); }}><Icon name="trash" size={16} />{t("Delete {name}", { name: own.name })}</MenuItem>}
              </div>
            </>
          )}
        </Menu>
        <div className="flex items-center">
        {own && <IconButton icon="plus" label={t("Add a symbol to {name}", { name: own.name })} onClick={onAdd} />}
        <Menu label={t("Order of the list")} align="right" button={<Icon name="sort" />}>
          {(close) => (["best", "worst", "name"] as const).map((o) => <MenuItem key={o} active={o === order} onClick={() => { setOrder(o); close(); }}>{t(orderNames(lens)[o])}</MenuItem>)}
        </Menu>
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

      <div className="px-3 pb-2 max-md:px-2">
        <input className={inputClass} placeholder={t("Filter this list")} aria-label={t("Filter this list")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="@container min-h-0 flex-1 overflow-y-auto px-1.5">
        {rows.map((i) => (
          <div key={i.symbol} className={`row flex items-center rounded-lg ${i.symbol === current ? "bg-selected" : "hover:bg-ink/5"}`}>
            <button type="button" onClick={() => onPick(i.symbol)} aria-current={i.symbol === current || undefined} className="flex min-w-0 flex-1 items-center gap-2.5 px-2 py-1.5 text-left text-sm">
              <Logo symbol={i.symbol} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{i.name}</span>
                <span className="block text-xs tabular-nums text-muted">{i.kind === "metal" ? "" : `${i.symbol} `}{i.price === null ? "" : formatPrice(i.price)}{perUnit(i.symbol)}</span>
              </span>
              <Spark values={stats.get(i.symbol)?.spark ?? []} />
              <span className={`w-16 text-right tabular-nums ${lensColor(values.get(i.symbol), lens)}`}>{formatLens(values.get(i.symbol), lens)}</span>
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
              : t("Nothing matches the filter.")}
          </div>
        )}
      </div>
    </div>
  );
}
