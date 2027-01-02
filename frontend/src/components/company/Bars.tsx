"use client";

import { useState } from "react";

export interface Bar { label: string; value: number | null }

/** One number over the years. The newest bar always shows its value, the others under the mouse or a finger. */
export default function Bars({ bars, format, label, height = 150, all, usual }: { /** The value of every bar is written, and all are equal */ all?: boolean; /** Drawn as a dashed line */ usual?: number | null; bars: Bar[]; format: (v: number) => string; label: string; height?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const values = bars.flatMap((b) => b.value ?? []);
  const [top, bottom] = [Math.max(0, usual ?? 0, ...values), Math.min(0, ...values)];
  const range = top - bottom || 1;
  // room for the value above the highest bar, and below the lowest one when it is negative
  const [above, below] = [20, bottom < 0 ? 20 : 2];
  const scale = (height - above - below) / range;
  const zero = above + top * scale;
  const last = bars.findLastIndex((b) => b.value !== null);
  const named = active !== null && bars[active]?.value !== null ? active : last;
  return (
    <div role="img" aria-label={`${label}: ${bars.map((b) => `${b.label} ${b.value === null ? "–" : format(b.value)}`).join(", ")}`} className="select-none" onPointerLeave={() => setActive(null)}>
      <div className="relative flex" style={{ height }}>
        <div className="absolute inset-x-0 h-px bg-line" style={{ top: zero }} />
        {usual != null && <div className="pointer-events-none absolute inset-x-0 z-[5] border-t border-dashed border-ink/70" style={{ top: zero - usual * scale }} />}
        {bars.map((b, i) => {
          const size = Math.max(2, Math.abs(b.value ?? 0) * scale);
          const isUp = (b.value ?? 0) >= 0;
          return (
            <div key={b.label} className="relative min-w-0 flex-1" onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
              {b.value === null ? <span className="absolute inset-x-0 text-center text-xs text-muted" style={{ top: zero - 18 }}>–</span> : (
                <div className={`absolute left-1/2 w-[62%] max-w-10 -translate-x-1/2 bg-accent transition-opacity motion-reduce:transition-none ${isUp ? "rounded-t" : "rounded-b"} ${all ? (i === 0 ? "" : "opacity-60") : i === named ? "" : "opacity-45"}`}
                  style={{ height: size, top: isUp ? zero - size : zero }} />
              )}
              {(all || i === named) && b.value !== null && (
                // at the edges it may not leave the chart
                <span className={`pointer-events-none absolute z-10 whitespace-nowrap rounded bg-panel px-1 text-xs font-semibold tabular-nums ${!all && i === 0 ? "left-0" : !all && i === bars.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2"}`}
                  style={isUp ? { top: zero - size - 18 } : { top: zero + size + 2 }}>{format(b.value)}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex text-xs text-muted">
        {bars.map((b, i) => <span key={b.label} className={`min-w-0 flex-1 text-center tabular-nums ${(all ? i === 0 : i === named) ? "font-semibold text-ink" : ""}`}>{b.label}</span>)}
      </div>
    </div>
  );
}
