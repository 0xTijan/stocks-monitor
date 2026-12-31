"use client";

import { useState } from "react";
import { candleAt } from "@/components/chart/PriceChart";
import { ChartModel, ModelLine } from "@/lib/chartModel";
import { changeColor, formatCompact, formatDate, formatPercent, formatPrice } from "@/lib/format";
import Logo from "./Logo";
import { Icon, IconName } from "./ui";

interface Props {
  model: ChartModel;
  pane: number;
  time: string | null;
  name?: string;
  hidden: Set<string>;
  onToggle: (id: string) => void;
  onHighlight: (id: string | null) => void;
  onSettings: (indicator: string) => void;
  onRemove: (line: ModelLine) => void;
}

function valueAt(line: ModelLine, time: string | null) {
  if (line.volumes) {
    const v = time ? line.volumes.find((x) => x.time === time) : line.volumes.at(-1);
    return v ? formatCompact(v.value) : "–";
  }
  const at = candleAt(line.candles, time);
  return at ? formatPrice(at.candle.close) : "–";
}

function Small({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-raised hover:text-ink">
      <Icon name={icon} size={14} />
    </button>
  );
}

export default function Legend({ model, pane, time, name, hidden, onToggle, onHighlight, onSettings, onRemove }: Props) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const lines = model.lines.filter((l) => l.pane === pane);
  const price = lines.find((l) => l.kind === "price");
  const others = lines.filter((l) => l !== price);

  // The lines of one indicator share a row
  const rows = new Map<string, ModelLine[]>();
  for (const l of others) rows.set(l.indicator ?? l.id, [...(rows.get(l.indicator ?? l.id) ?? []), l]);

  const open = choice ?? rows.size <= 8;
  const at = price && candleAt(price.candles, time);
  const base = at?.previous?.close ?? at?.candle.open;
  const change = at && base ? ((at.candle.close - base) / base) * 100 : null;

  return (
    <div className="flex flex-col items-start gap-0.5 text-xs">
      {price && (
        <div className="flex flex-wrap items-center gap-x-2.5 rounded bg-panel/80 px-1 tabular-nums">
          {name && <Logo symbol={price.label} size={20} />}
          <span className="text-sm font-semibold">{price.label}</span>
          {name && <span className="hidden text-muted sm:inline">{name}</span>}
          {at && (
            <>
              <span className="text-muted">{formatDate(at.candle.time)}</span>
              {(["open", "high", "low", "close"] as const).map((k) => (
                <span key={k} className={k === "close" ? "" : "hidden sm:inline"}>
                  <span className="text-muted">{k[0].toUpperCase()} </span>{formatPrice(at.candle[k])}
                </span>
              ))}
              {change !== null && <span className={changeColor(change)}>{formatPercent(change)}</span>}
            </>
          )}
        </div>
      )}
      {rows.size > 3 && (
        <button type="button" onClick={() => setChoice(!open)} aria-expanded={open}
          className="pointer-events-auto flex items-center gap-1 rounded bg-panel/80 px-1 text-muted hover:text-ink">
          <span className={open ? "rotate-180" : ""}><Icon name="down" size={14} /></span>
          {open ? "Hide list" : `Show ${rows.size} items`}
        </button>
      )}
      <div className={`pointer-events-auto flex max-h-[45dvh] flex-col items-start gap-0.5 overflow-y-auto ${open || rows.size <= 3 ? "" : "hidden"}`}>
        {[...rows].map(([id, group]) => {
          const off = hidden.has(id);
          return (
            <div key={id} onMouseEnter={() => onHighlight(group[0].id)} onMouseLeave={() => onHighlight(null)}
              className={`flex h-6 items-center gap-1.5 rounded bg-panel/80 pl-1 ${off ? "opacity-50" : ""}`}>
              {!group[0].volumes && <span className="h-0.5 w-3 rounded" style={{ background: group.find((l) => l.kind !== "histogram")?.color }} />}
              <span>{group[0].label}</span>
              {!off && <span className="flex gap-1.5 tabular-nums text-muted">{group.map((l) => <span key={l.id}>{valueAt(l, time)}</span>)}</span>}
              <span className="flex">
                <Small icon={off ? "eyeOff" : "eye"} label={`${off ? "Show" : "Hide"} ${group[0].label}`} onClick={() => onToggle(id)} />
                {group[0].indicator && <Small icon="settings" label={`${group[0].label} settings`} onClick={() => onSettings(id)} />}
                {(group[0].indicator || group[0].compare) && <Small icon="close" label={`Remove ${group[0].label}`} onClick={() => onRemove(group[0])} />}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
