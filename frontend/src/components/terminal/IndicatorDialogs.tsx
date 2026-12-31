"use client";

import { useState } from "react";
import { PALETTE } from "@/lib/chartModel";
import { Indicator, INDICATORS, indicatorType } from "@/lib/script";
import { Dialog, Icon, inputClass, PrimaryButton } from "./ui";

export function IndicatorPicker({ onPick, onClose }: { onPick: (type: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const list = INDICATORS.filter((i) => `${i.name} ${i.short} ${i.about}`.toLowerCase().includes(q));
  const pick = (key: string) => { onPick(key); setAdded(key); };
  return (
    <Dialog title="Indicators" onClose={onClose}>
      <div className="p-3">
        <input autoFocus className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && list[0] && pick(list[0].key)}
          placeholder="Search indicators" aria-label="Search indicators" />
      </div>
      <div className="min-h-40 overflow-y-auto pb-2">
        {list.map((i) => (
          <button key={i.key} type="button" onClick={() => pick(i.key)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-raised">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{i.name}</span>
              <span className="block text-xs text-muted">{i.about}</span>
            </span>
            {added === i.key ? <span className="flex items-center gap-1 text-xs text-accent"><Icon name="check" size={16} />Added</span> : <Icon name="plus" size={16} />}
          </button>
        ))}
        {list.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">No indicator matches “{query}”.</p>}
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
    <Dialog title={type.name} onClose={onClose}>
      <form className="flex flex-col gap-3 p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave({ ...indicator, params: values, color }); }}>
        {type.params.map((p, i) => (
          <label key={p.label} className="flex items-center justify-between gap-4 text-sm">
            {p.label}
            <input className={`${inputClass} max-w-28`} type="number" min={p.decimal ? 0.1 : 1} max={1000} step={p.decimal ? 0.1 : 1}
              value={params[i]} autoFocus={i === 0} onChange={(e) => setParams(params.map((v, n) => (n === i ? e.target.value : v)))} />
          </label>
        ))}
        <div className="flex items-center justify-between gap-4 text-sm">
          Color
          <ColorPicker value={PALETTE[color]} onChange={(c) => setColor(PALETTE.indexOf(c))} />
        </div>
        <PrimaryButton type="submit" disabled={!valid} className="mt-2 self-end">Save</PrimaryButton>
      </form>
    </Dialog>
  );
}

const COLOR_NAMES = ["Blue", "Orange", "Violet", "Yellow", "Pink", "Green"];

export function ColorPicker({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex gap-1">
      {PALETTE.map((c, i) => (
        <button key={c} type="button" aria-label={COLOR_NAMES[i]} title={COLOR_NAMES[i]} aria-pressed={c === value} onClick={() => onChange(c)}
          className={`h-7 w-7 rounded border-2 p-0.5 ${c === value ? "border-ink" : "border-transparent"}`}>
          <span className="block h-full w-full rounded-sm" style={{ background: c }} />
        </button>
      ))}
    </div>
  );
}
