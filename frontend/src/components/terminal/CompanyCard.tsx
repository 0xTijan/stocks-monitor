"use client";

import { useState } from "react";
import { Instrument } from "@/lib/api";
import { changeColor, formatCompact, formatPercent, formatPrice } from "@/lib/format";
import { Period, Stat } from "@/lib/market";
import Logo from "./Logo";

const PERIODS: { id: Period; name: string }[] = [
  { id: "week", name: "Week" }, { id: "month", name: "Month" }, { id: "quarter", name: "3 months" }, { id: "ytd", name: "This year" }, { id: "year", name: "Year" },
];
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/** One period: every company is a tick, the chosen one stands out */
function Rank({ name, value, all, ranked }: { name: string; value: number | null; all: number[]; ranked: boolean }) {
  const sorted = [...all].sort((a, b) => a - b);
  const low = sorted[Math.floor(sorted.length * 0.03)] ?? 0;
  const high = sorted[Math.ceil(sorted.length * 0.97) - 1] ?? 1;
  const at = (v: number) => `${Math.max(0, Math.min(1, (v - low) / (high - low || 1))) * 100}%`;
  return (
    <div className="grid grid-cols-[4.25rem_1fr_4.25rem_2.25rem] items-center gap-2 py-1">
      <dt className="text-muted">{name}</dt>
      <dd aria-hidden className="relative h-4">
        {all.map((v, i) => <span key={i} className="absolute inset-y-1 w-px bg-muted/45" style={{ left: at(v) }} />)}
        {value !== null && <span className={`absolute inset-y-0 w-1 -translate-x-1/2 rounded-full ${value < 0 ? "bg-down" : "bg-up"}`} style={{ left: at(value) }} />}
      </dd>
      <dd className={`text-right tabular-nums ${changeColor(value)}`}>{value === null ? "–" : formatPercent(value)}</dd>
      <dd className="text-right text-xs tabular-nums text-muted">{value === null || !ranked ? "" : ordinal(all.filter((v) => v > value).length + 1)}</dd>
    </div>
  );
}

export default function CompanyCard({ instrument, stats, stockSymbols }: { instrument: Instrument; stats: Map<string, Stat>; stockSymbols: Set<string> }) {
  const [more, setMore] = useState(false);
  const stat = stats.get(instrument.symbol);
  const stocks = [...stats.values()].filter((s) => stockSymbols.has(s.symbol));
  const facts = [
    ["Market value", instrument.marketCap && `€${formatCompact(instrument.marketCap)}`],
    ["Sector", instrument.sector && instrument.sector.charAt(0) + instrument.sector.slice(1).toLowerCase()],
    ["Exchange", instrument.country === "Slovenia" ? "Ljubljana" : instrument.country === "Croatia" ? "Zagreb" : "Vienna"],
    ["ISIN", instrument.isin],
  ].filter(([, v]) => v);

  return (
    <section aria-label={instrument.name} className="overflow-y-auto px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <Logo symbol={instrument.symbol} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-lg font-semibold leading-tight">{instrument.name}</h2>
          <p className="tabular-nums">
            <span className="text-lg font-semibold">{instrument.price === null ? "–" : formatPrice(instrument.price)}</span>{" "}
            {instrument.change !== null && <span className={changeColor(instrument.change)}>{formatPercent(instrument.change)} on the day</span>}
          </p>
        </div>
      </div>

      {stat && (
        <>
          <div className="mt-3 tabular-nums">
            <div className="relative h-1.5 rounded-full bg-line">
              <span className="absolute top-1/2 h-4 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${((stat.last - stat.low) / (stat.high - stat.low || 1)) * 100}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-xs text-muted"><span>{formatPrice(stat.low)} year’s low</span><span>year’s high {formatPrice(stat.high)}</span></div>
          </div>
          <h3 className="mt-3 text-xs text-muted">Compared with {stocks.length} stocks</h3>
          <dl className="mt-0.5">
            {PERIODS.map(({ id, name }) => (
              <Rank key={id} name={name} value={stat.periods[id]} ranked={instrument.kind === "stock"}
                all={stocks.map((s) => s.periods[id]).filter((v): v is number => v !== null)} />
            ))}
          </dl>
        </>
      )}

      <dl className="mt-2 space-y-1">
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
