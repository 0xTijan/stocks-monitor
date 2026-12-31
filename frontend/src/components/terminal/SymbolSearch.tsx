"use client";

import { t, tData } from "@/lib/language";
import { useMemo, useState } from "react";
import { Instrument, onlyCountry } from "@/lib/api";
import { changeColor, formatPercent } from "@/lib/format";
import Logo from "./Logo";
import { Dialog, inputClass } from "./ui";

export default function SymbolSearch({ title, instruments, initial = "", allowRatio, onPick, onClose }: {
  title: string;
  instruments: Instrument[];
  initial?: string;
  /** Also offer formulas such as SBITOP / CBX */
  allowRatio?: boolean;
  onPick: (symbol: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState(initial);
  const [index, setIndex] = useState(0);

  const options = useMemo(() => {
    const parts = query.toUpperCase().split("/").map((s) => s.trim());
    if (allowRatio && parts.length === 2 && parts.every((p) => instruments.some((i) => i.symbol === p))) {
      return [{ symbol: parts.join(" / "), name: "Ratio", detail: "", change: null as number | null }];
    }
    const q = query.trim().toLowerCase();
    return instruments
      .filter((i) => !q || i.symbol.toLowerCase().includes(q) || i.name.toLowerCase().includes(q) || i.isin.toLowerCase() === q)
      .sort((a, b) => Number(b.symbol.toLowerCase().startsWith(q)) - Number(a.symbol.toLowerCase().startsWith(q)))
      .map((i) => ({ symbol: i.symbol, name: i.name, detail: i.country ? t(i.kind === "stock" ? "{country} stock" : "{country} index", { country: tData(i.country) }) : t("in euros"), change: i.change }));
  }, [query, instruments, allowRatio]);

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="p-3">
        <input
          autoFocus
          className={inputClass}
          value={query}
          aria-label={t("Search by symbol or name")}
          placeholder={allowRatio ? t("Symbol, name, or a ratio like {ratio}", { ratio: { si: "KRKG / SBITOP", hr: "KOEI / CBX", both: "SBITOP / CBX" }[onlyCountry(instruments) ?? "both"] }) : t("Symbol or name")}
          onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              const next = Math.max(0, Math.min(options.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)));
              setIndex(next);
              document.getElementById(`option-${next}`)?.scrollIntoView({ block: "nearest" });
            }
            if (e.key === "Enter" && options[index]) onPick(options[index].symbol);
          }}
        />
      </div>
      <div className="min-h-40 overflow-y-auto pb-2">
        {options.map((o, i) => (
          <button key={o.symbol} id={`option-${i}`} type="button" onClick={() => onPick(o.symbol)} onMouseMove={() => setIndex(i)}
            className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm ${i === index ? "bg-raised" : ""}`}>
            {o.name !== "Ratio" && <Logo symbol={o.symbol} size={24} />}
            <span className={`shrink-0 font-semibold ${o.name === "Ratio" ? "" : "w-16"}`}>{o.symbol}</span>
            <span className="min-w-0 flex-1 truncate">{o.name === "Ratio" ? t("Ratio") : o.name}</span>
            <span className="hidden text-xs text-muted sm:block">{o.detail}</span>
            {o.change !== null && <span className={`w-16 text-right tabular-nums ${changeColor(o.change)}`}>{formatPercent(o.change)}</span>}
          </button>
        ))}
        {options.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t("Nothing matches “{query}”.", { query })}</p>}
      </div>
    </Dialog>
  );
}
