"use client";

import { t } from "@/lib/language";
import { useState } from "react";
import { Indicator, INDICATORS, indicatorType } from "@/lib/script";
import { isDashed, SLOT_NAMES, slotColor } from "@/lib/theme";
import { useTheme } from "./theme-context";
import { Dialog, Icon, inputClass, PrimaryButton } from "./ui";

export function IndicatorPicker({ onPick, onClose }: { onPick: (type: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const list = INDICATORS.filter((i) => `${i.name} ${i.short} ${i.about} ${t(i.name)} ${t(i.about)}`.toLowerCase().includes(q));
  const pick = (key: string) => { onPick(key); setAdded(key); };
  return (
    <Dialog title={t("Indicators")} onClose={onClose}>
      <div className="p-3">
        <input autoFocus className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && list[0] && pick(list[0].key)}
          placeholder={t("Search indicators")} aria-label={t("Search indicators")} />
      </div>
      <div className="min-h-40 overflow-y-auto pb-2">
        {list.map((i) => (
          <button key={i.key} type="button" onClick={() => pick(i.key)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-raised">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{t(i.name)}</span>
              <span className="block text-xs text-muted">{t(i.about)}</span>
            </span>
            {added === i.key ? <span className="flex items-center gap-1 text-xs text-accent"><Icon name="check" size={16} />{t("Added")}</span> : <Icon name="plus" size={16} />}
          </button>
        ))}
        {list.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t("No indicator matches “{query}”.", { query })}</p>}
      </div>
    </Dialog>
  );
}

export function IndicatorSettings({ indicator, onSave, onClose }: {
  indicator: Indicator; onSave: (i: Indicator) => void; onClose: () => void;
}) {
  const type = indicatorType(indicator.type);
  const [params, setParams] = useState(indicator.params.map(String));
  const [color, setColor] = useState(indicator.color);
  const values = params.map(Number);
  const valid = values.every((v, i) => params[i].trim() !== "" && (type.params[i].decimal ? v > 0 : Number.isInteger(v) && v >= 1 && v <= 1000));
  return (
    <Dialog title={t(type.name)} onClose={onClose}>
      <form className="flex flex-col gap-3 p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave({ ...indicator, params: values, color }); }}>
        {type.params.map((p, i) => (
          <label key={p.label} className="flex items-center justify-between gap-4 text-sm">
            {t(p.label)}
            <input className={`${inputClass} max-w-28`} type="number" min={p.decimal ? 0.1 : 1} max={1000} step={p.decimal ? 0.1 : 1}
              value={params[i]} autoFocus={i === 0} onChange={(e) => setParams(params.map((v, n) => (n === i ? e.target.value : v)))} />
          </label>
        ))}
        <div className="flex items-center justify-between gap-4 text-sm">
          {t("Color")}
          <ColorPicker value={color} onChange={setColor} count={8} />
        </div>
        <PrimaryButton type="submit" disabled={!valid} className="mt-2 self-end">{t("Save")}</PrimaryButton>
      </form>
    </Dialog>
  );
}

/** `count` 4 offers the plain colors, 8 also the dashed ones */
export function ColorPicker({ value, count, onChange }: { value: number; count: 4 | 8; onChange: (slot: number) => void }) {
  const theme = useTheme();
  return (
    <div className="flex gap-0.5">
      {SLOT_NAMES.slice(0, count).map((name, slot) => (
        <button key={name} type="button" aria-label={t(name)} title={t(name)} aria-pressed={slot === value} onClick={() => onChange(slot)}
          className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${slot === value ? "border-ink" : "border-transparent hover:border-line"}`}>
          {isDashed(slot)
            ? <span className="w-4 border-t-4 border-dotted" style={{ borderColor: slotColor(slot, theme) }} />
            : <span className="h-4 w-4 rounded-full" style={{ background: slotColor(slot, theme) }} />}
        </button>
      ))}
    </div>
  );
}
