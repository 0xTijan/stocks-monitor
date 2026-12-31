"use client";

import { useState } from "react";
import { Instrument } from "@/lib/api";
import { changeColor, formatCompact, formatPercent, formatPrice } from "@/lib/format";
import { Period, Stat } from "@/lib/market";
import Logo from "./Logo";

const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "1W" }, { id: "month", label: "1M" }, { id: "quarter", label: "3M" },
  { id: "half", label: "6M" }, { id: "ytd", label: "YTD" }, { id: "year", label: "1Y" },
];

export default function CompanyCard({ instrument, stat }: { instrument: Instrument; stat: Stat | undefined }) {
  const [more, setMore] = useState(false);
  const facts = [
    ["Market cap", instrument.marketCap && `€${formatCompact(instrument.marketCap)}`],
    ["Sector", instrument.sector && instrument.sector.charAt(0) + instrument.sector.slice(1).toLowerCase()],
    ["Country", instrument.country],
    ["ISIN", instrument.isin],
  ].filter(([, v]) => v);

  return (
    <section aria-label={instrument.name} className="overflow-y-auto px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <Logo symbol={instrument.symbol} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{instrument.name}</h2>
          <p className="tabular-nums">
            <span className="text-xl font-semibold">{instrument.price === null ? "–" : formatPrice(instrument.price)}</span>{" "}
            {instrument.change !== null && <span className={changeColor(instrument.change)}>{formatPercent(instrument.change)}</span>}
          </p>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-1">
        {PERIODS.map(({ id, label }) => {
          const change = stat?.periods[id] ?? null;
          return (
            <div key={id} className="tile rounded bg-raised px-2 py-1.5">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className={`tabular-nums ${changeColor(change)}`}>{change === null ? "–" : formatPercent(change)}</dd>
            </div>
          );
        })}
      </dl>

      <dl className="mt-3 space-y-1">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4"><dt className="shrink-0 text-muted">{label}</dt><dd className="text-right">{value}</dd></div>
        ))}
      </dl>
      {instrument.description && (
        <p className="mt-3 text-muted">
          {more || instrument.description.length < 140 ? instrument.description : `${instrument.description.slice(0, 130)}… `}
          {!more && instrument.description.length >= 140 && <button type="button" className="text-accent underline" onClick={() => setMore(true)}>More</button>}
        </p>
      )}
      {instrument.website && <a className="mt-2 inline-block text-accent underline" href={instrument.website} target="_blank" rel="noopener noreferrer">Website</a>}
    </section>
  );
}
