"use client";

import { createContext, useContext, useLayoutEffect, useRef } from "react";
import { Instrument } from "@/lib/api";
import { changeColor, formatCompact, formatPercent, formatPrice, perUnit, sentenceCase, withEuro, withPercent } from "@/lib/format";
import { t, tData } from "@/lib/language";
import { Period, Stat } from "@/lib/market";
import { useValuation } from "./CompanyCard";
import Logo from "./Logo";
import { Icon } from "./ui";

/** Changes of the price, for cards that appear far away from the data */
export const Stats = createContext<Map<string, Stat>>(new Map());

export const symbolLink = (symbol: string) => `/?symbol=${encodeURIComponent(symbol)}`;

const PERIODS = [["month", "1M"], ["half", "6M"], ["year", "1Y"]] as const satisfies [Period, string][];

/** A small card next to a symbol in a script. A click opens the company in a new tab. */
export default function SymbolCard({ instrument, place, onEnter, onLeave, onOpen }: {
  instrument: Instrument; /** Of the symbol, on the screen */ place: DOMRect; onEnter: () => void; onLeave: () => void; onOpen: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const stat = useContext(Stats).get(instrument.symbol);
  const { pe, dividend_yield } = useValuation(instrument, 0);
  useLayoutEffect(() => {
    const box = ref.current!;
    if (!box.matches(":popover-open")) box.showPopover?.();
    const up = window.innerHeight - place.bottom < box.offsetHeight + 12 && place.top > box.offsetHeight + 12;
    box.style.left = `${Math.max(8, Math.min(place.left, window.innerWidth - box.offsetWidth - 8))}px`;
    box.style.top = `${up ? place.top - box.offsetHeight - 4 : place.bottom + 4}px`;
  }, [place, pe, dividend_yield]);
  const facts = [
    [t("Market cap"), instrument.marketCap && withEuro(formatCompact(instrument.marketCap))],
    [t("P/E"), pe !== undefined && formatPrice(pe)],
    [t("Dividend yield"), dividend_yield !== undefined && withPercent(formatPrice(dividend_yield))],
  ].filter(([, v]) => v);
  return (
    <div ref={ref} popover="manual" onPointerEnter={onEnter} onPointerLeave={onLeave} className="card fixed m-0 w-72 max-w-[calc(100vw-1rem)] rounded-lg border border-line bg-panel p-0 text-sm text-ink shadow-xl shadow-black/15">
      <a href={symbolLink(instrument.symbol)} target="_blank" onClick={onOpen} className="block rounded-lg p-3 hover:bg-ink/5">
        <span className="flex items-center gap-3">
          <Logo symbol={instrument.symbol} size={36} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{instrument.name}</span>
            <span className="block truncate text-xs text-muted">{[instrument.symbol, instrument.sector && sentenceCase(tData(instrument.sector))].filter(Boolean).join(" · ")}</span>
          </span>
        </span>
        <span className="mt-2 block tabular-nums">
          <span className="text-lg font-semibold">{instrument.price === null ? "–" : formatPrice(instrument.price)}</span><span className="text-muted">{perUnit(instrument.symbol)}</span>{" "}
          {instrument.change !== null && <span className={changeColor(instrument.change)}>{formatPercent(instrument.change)}</span>}
        </span>
        {stat && <span className="mt-2 grid grid-cols-3 gap-1 tabular-nums">
          {PERIODS.map(([id, label]) => {
            const change = stat.periods[id];
            return <span key={id} className="tile rounded bg-raised px-2 py-1"><span className="block text-xs text-muted">{t(label)}</span><span className={changeColor(change)}>{change === null ? "–" : formatPercent(change)}</span></span>;
          })}
        </span>}
        {facts.length > 0 && <span className="mt-2 block space-y-0.5">
          {facts.map(([label, value]) => <span key={String(label)} className="flex justify-between gap-4"><span className="text-muted">{label}</span><span className="tabular-nums">{value}</span></span>)}
        </span>}
        <span className="mt-2 flex items-center gap-1 text-accent"><Icon name="external" size={14} />{t("Open in a new tab")}</span>
      </a>
    </div>
  );
}
