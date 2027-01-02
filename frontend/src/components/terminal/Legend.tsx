"use client";

import { t } from "@/lib/language";
import { useState } from "react";
import { candleAt } from "@/components/chart/PriceChart";
import { ChartModel, ModelLine } from "@/lib/chartModel";
import { changeColor, formatCompact, formatDate, formatPercent, formatPrice } from "@/lib/format";
import { isDashed, slotColor, Theme } from "@/lib/theme";
import { Icon, IconName } from "./ui";

function valueAt(line: ModelLine, time: string | null) {
  if (line.volumes) {
    const v = time ? line.volumes.find((x) => x.time === time) : line.volumes.at(-1);
    return v ? formatCompact(v.value) : "–";
  }
  const at = candleAt(line.candles, time);
  return !at ? "–" : Math.abs(at.candle.close) >= 1e6 ? formatCompact(at.candle.close) : formatPrice(at.candle.close);
}

const Small = ({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) => (
  <button type="button" aria-label={label} title={label} onClick={onClick} className="ml-0.5 flex h-6 w-6 items-center justify-center rounded text-muted hover:bg-raised hover:text-ink">
    <Icon name={icon} size={14} />
  </button>
);

/** Values under the crosshair, or the latest ones */
export default function Legend({ model, theme, pane, time, hidden, isScript, controls, onToggle, onHighlight }: {
  model: ChartModel;
  theme: Theme;
  pane: number;
  time: string | null;
  hidden: Set<string>;
  /** Items of a script chart can't be changed in the sentence, so they are listed here */
  isScript: boolean;
  /** Buttons for each line, for the layout without the sentence */
  controls?: { onSettings: (indicator: string) => void; onRemove: (line: ModelLine) => void };
  onToggle: (id: string) => void;
  onHighlight: (id: string | null) => void;
}) {
  const [choice, setChoice] = useState<boolean | null>(null);
  const lines = model.lines.filter((l) => l.pane === pane);
  const price = lines.find((l) => l.kind === "price");

  // The lines of one indicator belong together
  const rows = new Map<string, ModelLine[]>();
  for (const l of lines) {
    const id = l.indicator ?? l.id;
    // a comparison lists the main company too, like the others
    if ((l !== price || model.percent) && (isScript || controls || l.volumes || !hidden.has(id))) rows.set(id, [...(rows.get(id) ?? []), l]);
  }

  const at = price && candleAt(price.candles, time);
  const base = at?.previous?.close ?? at?.candle.open;
  const change = at && base ? ((at.candle.close - base) / base) * 100 : null;
  const many = rows.size > 8;
  const open = choice ?? !many;

  return (
    <div className="flex flex-col items-start gap-1 text-xs">
      {at && (
        <p className="flex flex-wrap gap-x-3 rounded bg-panel/85 px-1 tabular-nums">
          <span className="font-semibold">{formatDate(at.candle.time)}</span>
          {!model.percent && (["open", "high", "low", "close"] as const).map((k) => (
            <span key={k} className={k === "close" ? "" : "hidden sm:inline"}><span className="text-muted">{t(k)} </span>{formatPrice(at.candle[k])}</span>
          ))}
          {!model.percent && change !== null && <span className={changeColor(change)}>{formatPercent(change)}</span>}
        </p>
      )}
      {many && (
        <button type="button" onClick={() => setChoice(!open)} aria-expanded={open} className="pointer-events-auto flex items-center gap-1 rounded bg-panel/85 px-1 text-muted hover:text-ink">
          <Icon name={open ? "up" : "down"} size={14} />{open ? t("Hide list") : t("Show {n} items", { n: rows.size })}
        </button>
      )}
      {open && (
        <ul className={`pointer-events-auto flex max-h-[45dvh] overflow-y-auto rounded bg-panel/85 px-1 ${many || controls ? "flex-col" : "flex-wrap gap-x-4 gap-y-0.5"}`}>
          {[...rows].map(([id, group]) => {
            const off = hidden.has(id);
            const main = group.find((l) => l.kind !== "histogram") ?? group[0];
            const name = main.volumes ? t("Volume") : main.label;
            return (
              <li key={id} className="flex items-center" onMouseEnter={() => onHighlight(group[0].id)} onMouseLeave={() => onHighlight(null)}>
                <button type="button" disabled={main === price} onClick={() => onToggle(id)} title={main === price ? undefined : off ? t("Show") : t("Hide")} aria-pressed={!off} aria-label={`${t("Show")} ${name}`}
                  className={`flex h-5 items-center gap-1.5 ${off ? "line-through opacity-50" : ""}`}>
                  {!main.volumes && <span className={`w-3.5 border-t-2 ${isDashed(main.slot) ? "border-dashed" : ""}`} style={{ borderColor: slotColor(main.slot, theme) }} />}
                  <span className="text-muted">{name}</span>
                  {!off && group.map((l) => <span key={l.id} className="tabular-nums">{valueAt(l, time)}</span>)}
                </button>
                {controls && main.indicator && <Small icon="settings" label={t("{name} settings", { name })} onClick={() => controls.onSettings(id)} />}
                {controls && (main.indicator || main.compare) && <Small icon="close" label={`${t("Remove")} ${name}`} onClick={() => controls.onRemove(main)} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
