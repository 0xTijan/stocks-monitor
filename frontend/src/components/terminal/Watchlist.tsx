"use client";

import { useMemo, useState } from "react";
import { Instrument } from "@/lib/api";
import { changeColor, formatPercent, formatPrice } from "@/lib/format";
import { newId } from "@/lib/script";
import Logo from "./Logo";
import { Icon, IconButton, inputClass, Menu, MenuItem } from "./ui";

export interface WatchlistData { id: string; name: string; symbols: string[] }

const BUILT_IN: { id: string; name: string; test: (i: Instrument) => boolean }[] = [
  { id: "all", name: "All stocks", test: (i) => i.kind === "stock" },
  { id: "si", name: "Slovenia", test: (i) => i.kind === "stock" && i.country === "Slovenia" },
  { id: "hr", name: "Croatia", test: (i) => i.kind === "stock" && i.country === "Croatia" },
  { id: "indexes", name: "Indexes", test: (i) => i.kind === "index" },
];

type Sort = "symbol" | "price" | "change";

export default function Watchlist({ instruments, lists, active, current, onActive, onLists, onPick, onAdd }: {
  instruments: Instrument[];
  lists: WatchlistData[];
  active: string;
  current: string;
  onActive: (id: string) => void;
  onLists: (lists: WatchlistData[]) => void;
  onPick: (symbol: string) => void;
  onAdd: () => void;
}) {
  const [sort, setSort] = useState<{ key: Sort; down: boolean } | null>(null);
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null);
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState(false);

  const own = lists.find((l) => l.id === active);
  const builtIn = BUILT_IN.find((l) => l.id === active) ?? BUILT_IN[0];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const found = (own
      ? own.symbols.map((s) => instruments.find((i) => i.symbol === s)).filter((i) => i !== undefined)
      : instruments.filter(builtIn.test)
    ).filter((i) => !q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q));
    if (!sort) return found;
    const dir = sort.down ? -1 : 1;
    return [...found].sort((a, b) =>
      dir * (sort.key === "symbol" ? a.symbol.localeCompare(b.symbol) : (a[sort.key] ?? -Infinity) - (b[sort.key] ?? -Infinity))
    );
  }, [instruments, own, builtIn, sort, query]);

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

  const header = (key: Sort, label: string, className: string) => (
    <button type="button" className={`hover:text-ink ${className}`}
      onClick={() => setSort(sort?.key !== key ? { key, down: key !== "symbol" } : { key, down: !sort.down })}>
      {label}{sort?.key === key ? (sort.down ? " ↓" : " ↑") : ""}
    </button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-1.5">
        <Menu label="Choose a watchlist" button={<><span className="max-w-40 truncate font-semibold">{own?.name ?? builtIn.name}</span><Icon name="down" size={16} /></>}>
          {(close) => (
            <>
              {[...BUILT_IN, ...lists].map((l, i) => (
                <div key={l.id} className={i === BUILT_IN.length ? "border-t border-line" : ""}>
                  <MenuItem active={l.id === (own?.id ?? builtIn.id)} onClick={() => { onActive(l.id); setDeleting(false); close(); }}>{l.name}</MenuItem>
                </div>
              ))}
              <div className="border-t border-line">
                <MenuItem onClick={() => { setNaming({ id: null, name: "" }); close(); }}><Icon name="plus" size={16} />New watchlist</MenuItem>
                {own && <MenuItem onClick={() => { setNaming({ id: own.id, name: own.name }); close(); }}><Icon name="pencil" size={16} />Rename {own.name}</MenuItem>}
                {own && <MenuItem onClick={() => { setDeleting(true); close(); }}><Icon name="trash" size={16} />Delete {own.name}</MenuItem>}
              </div>
            </>
          )}
        </Menu>
        {own && <IconButton icon="plus" label={`Add a symbol to ${own.name}`} onClick={onAdd} />}
      </div>

      {naming && (
        <form className="flex gap-1.5 border-b border-line p-2" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
          <input autoFocus className={inputClass} placeholder="Watchlist name" aria-label="Watchlist name" value={naming.name} maxLength={40}
            onChange={(e) => setNaming({ ...naming, name: e.target.value })} onKeyDown={(e) => e.key === "Escape" && setNaming(null)} />
          <IconButton icon="check" label="Save name" type="submit" disabled={!naming.name.trim()} />
          <IconButton icon="close" label="Cancel" onClick={() => setNaming(null)} />
        </form>
      )}
      {deleting && own && (
        <div className="flex items-center gap-1 border-b border-line p-2 text-sm">
          <span className="flex-1">Delete {own.name}?</span>
          <button type="button" className="h-9 rounded px-3 font-semibold text-down hover:bg-raised"
            onClick={() => { onLists(lists.filter((l) => l.id !== own.id)); onActive("all"); setDeleting(false); }}>Delete</button>
          <button type="button" className="h-9 rounded px-3 hover:bg-raised" onClick={() => setDeleting(false)}>Keep</button>
        </div>
      )}

      <div className="p-2">
        <input className={inputClass} placeholder="Filter this list" aria-label="Filter this list" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <div className="flex px-3 pb-1 text-xs text-muted">
        {header("symbol", "Symbol", "flex-1 text-left")}
        {header("price", "Last", "w-[4.5rem] text-right")}
        {header("change", "Change", "w-[4.5rem] text-right")}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {rows.map((i) => (
          <div key={i.symbol} className={`group flex items-center ${i.symbol === current ? "bg-accent/15" : "hover:bg-raised"}`}>
            <button type="button" onClick={() => onPick(i.symbol)} className="flex min-w-0 flex-1 items-center py-1.5 pl-3 pr-3 text-left text-sm">
              <span className="mr-2.5"><Logo symbol={i.symbol} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{i.symbol}</span>
                <span className="block truncate text-xs text-muted">{i.name}</span>
              </span>
              <span className="w-[4.5rem] text-right tabular-nums">{i.price === null ? "–" : formatPrice(i.price)}</span>
              <span className={`w-[4.5rem] text-right tabular-nums ${changeColor(i.change)}`}>{i.change === null ? "–" : formatPercent(i.change)}</span>
            </button>
            {own && (
              <button type="button" aria-label={`Remove ${i.symbol} from ${own.name}`} title="Remove from list"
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
              ? <button type="button" className="text-accent hover:underline" onClick={onAdd}>Add the first symbol</button>
              : "Nothing matches the filter."}
          </div>
        )}
      </div>
    </div>
  );
}
