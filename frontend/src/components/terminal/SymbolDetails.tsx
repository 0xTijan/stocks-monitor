"use client";

import { useEffect, useState } from "react";
import { Instrument, loadCloses } from "@/lib/api";
import { changeColor, formatCompact, formatPercent, formatPrice } from "@/lib/format";

const PERIODS: { label: string; start: (d: Date) => void }[] = [
  { label: "1W", start: (d) => d.setUTCDate(d.getUTCDate() - 7) },
  { label: "1M", start: (d) => d.setUTCMonth(d.getUTCMonth() - 1) },
  { label: "3M", start: (d) => d.setUTCMonth(d.getUTCMonth() - 3) },
  { label: "6M", start: (d) => d.setUTCMonth(d.getUTCMonth() - 6) },
  { label: "YTD", start: (d) => { d.setUTCMonth(0, 1); d.setUTCDate(0); } },
  { label: "1Y", start: (d) => d.setUTCFullYear(d.getUTCFullYear() - 1) },
];

function performance(closes: { date: string; close: number }[]) {
  const last = closes.at(-1);
  return PERIODS.map(({ label, start }) => {
    if (!last) return { label, change: null };
    const day = new Date(`${last.date}T00:00:00Z`);
    start(day);
    const iso = day.toISOString().slice(0, 10);
    const base = closes.findLast((c) => c.date <= iso);
    return { label, change: base ? ((last.close - base.close) / base.close) * 100 : null };
  });
}

export default function SymbolDetails({ instrument, refresh }: { instrument: Instrument; refresh: number }) {
  const [loaded, setLoaded] = useState<{ symbol: string; rows: ReturnType<typeof performance> } | null>(null);
  const [more, setMore] = useState(false);
  const { symbol } = instrument;

  useEffect(() => {
    let active = true;
    loadCloses(symbol)
      .then((closes) => active && setLoaded({ symbol, rows: performance(closes) }))
      .catch(() => active && setLoaded({ symbol, rows: [] }));
    return () => { active = false; };
  }, [symbol, refresh]);

  const rows = loaded?.symbol === symbol ? loaded.rows : null;
  const facts = [
    ["Market cap", instrument.marketCap && `€${formatCompact(instrument.marketCap)}`],
    ["Sector", instrument.sector && instrument.sector.charAt(0) + instrument.sector.slice(1).toLowerCase()],
    ["Country", instrument.country],
    ["ISIN", instrument.isin],
  ].filter(([, v]) => v);

  return (
    <div className="max-h-[45%] shrink-0 overflow-y-auto border-t border-line p-3 text-sm">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{instrument.name}</h2>
          <p className="tabular-nums">
            <span className="text-xl font-semibold">{instrument.price === null ? "–" : formatPrice(instrument.price)}</span>{" "}
            {instrument.change !== null && <span className={changeColor(instrument.change)}>{formatPercent(instrument.change)}</span>}
          </p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {instrument.logo && <img src={instrument.logo} alt="" className="max-h-9 max-w-20 rounded bg-white p-1" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-1">
        {(rows ?? PERIODS.map((p) => ({ label: p.label, change: null }))).map((p) => (
          <div key={p.label} className="rounded bg-raised px-2 py-1.5">
            <dt className="text-xs text-muted">{p.label}</dt>
            <dd className={`tabular-nums ${changeColor(p.change)}`}>{p.change === null ? "–" : formatPercent(p.change)}</dd>
          </div>
        ))}
      </dl>

      <dl className="mt-3 space-y-1">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right">{value}</dd>
          </div>
        ))}
      </dl>
      {instrument.description && (
        <p className="mt-3 text-muted">
          {more || instrument.description.length < 140 ? instrument.description : `${instrument.description.slice(0, 130)}… `}
          {!more && instrument.description.length >= 140 && <button type="button" className="text-accent hover:underline" onClick={() => setMore(true)}>More</button>}
        </p>
      )}
      {instrument.website && <a className="mt-2 inline-block text-accent hover:underline" href={instrument.website} target="_blank" rel="noopener noreferrer">Website</a>}
    </div>
  );
}
