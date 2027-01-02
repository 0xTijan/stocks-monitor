"use client";

import { t } from "@/lib/language";
import { useState } from "react";
import { ownIndicators, OwnIndicator } from "@/lib/own";
import { REPORT_GROUPS } from "@/lib/reportWords";
import { Indicator, INDICATORS, IndicatorType, indicatorType, REPORTED, ownTypes, sayOf } from "@/lib/script";
import { isDashed, SLOT_NAMES, slotColor } from "@/lib/theme";
import { useTheme } from "./theme-context";
import { Button, Dialog, Icon, IconButton, inputClass, PrimaryButton } from "./ui";

export function IndicatorPicker({ isCompany, onPick, onEdit, onClose }: { /** Others publish no reports */ isCompany: boolean; onPick: (type: string) => void; /** One of the user, or a new one */ onEdit: (own: OwnIndicator | null) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const matches = (i: IndicatorType) => `${i.name} ${i.short} ${i.about} ${t(i.name)} ${t(i.about)}`.toLowerCase().includes(q);
  const list = INDICATORS.filter(matches);
  // a saved indicator with the same name goes before the word of the language
  const reported = isCompany ? REPORTED.filter((i) => matches(i) && !ownIndicators().some((o) => o.name === i.key)) : [];
  const row = (i: IndicatorType) => (
    <button key={i.key} type="button" onClick={() => pick(i.key)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-raised">
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{t(i.name)}</span>
        <span className="block text-xs text-muted">{t(i.about)}</span>
      </span>
      {added === i.key ? <span className="flex items-center gap-1 text-xs text-accent"><Icon name="check" size={16} />{t("Added")}</span> : <Icon name="plus" size={16} />}
    </button>
  );
  const own = ownIndicators().filter((i) => `${i.name} ${i.about} ${i.code}`.toLowerCase().includes(q));
  const types = ownTypes();
  const firstOwn = types.find((x) => own.includes(x.own!));
  const first = firstOwn ?? list[0] ?? reported[0];
  const pick = (key: string) => { onPick(key); setAdded(key); };
  return (
    <Dialog title={t("Indicators")} onClose={onClose}>
      <div className="p-3">
        <input autoFocus className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && first && pick(first.key)}
          placeholder={t("Search indicators")} aria-label={t("Search indicators")} />
      </div>
      <div className="min-h-40 overflow-y-auto pb-2">
        <div className="flex items-center justify-between gap-2 pl-4 pr-3">
          <h3 className="text-xs font-semibold text-muted">{t("My indicators")}</h3>
          <Button onClick={() => onEdit(null)}><Icon name="plus" size={16} />{t("New indicator")}</Button>
        </div>
        {own.map((o) => {
          const type = types.find((x) => x.own === o);
          const name = <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{o.name}</span><span className="block truncate text-xs text-muted">{o.about || o.code}</span></span>;
          return (
            <div key={o.id} className="flex items-center pr-3">
              {type ? (
                <button type="button" onClick={() => pick(type.key)} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left hover:bg-raised">
                  {name}{added === type.key ? <span className="flex items-center gap-1 text-xs text-accent"><Icon name="check" size={16} />{t("Added")}</span> : <Icon name="plus" size={16} />}
                </button>
              ) : <div className="flex min-w-0 flex-1 items-center gap-3 px-4 py-2">{name}<span className="text-xs text-muted">{t("only in scripts")}</span></div>}
              <IconButton icon="pencil" size={16} label={t("Edit {name}", { name: o.name })} onClick={() => onEdit(o)} />
            </div>
          );
        })}
        {ownIndicators().length === 0 && !q && <p className="px-4 pb-2 text-xs text-muted">{t("Calculations that you name and save appear here, and work in every script.")}</p>}
        {list.length > 0 && <h3 className="px-4 pb-1 pt-2 text-xs font-semibold text-muted">{t("Ready indicators")}</h3>}
        {list.map(row)}
        {REPORT_GROUPS.map((group) => [group, reported.filter((i) => i.group === group)] as const).filter(([, all]) => all.length > 0).map(([group, all]) => (
          <div key={group}>
            <h3 className="px-4 pb-1 pt-3 text-xs font-semibold text-muted">{t("Company")}: {t(group)}</h3>
            {all.map(row)}
          </div>
        ))}
        {list.length + own.length + reported.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">{t("No indicator matches “{query}”.", { query })}</p>}
      </div>
    </Dialog>
  );
}

export function IndicatorSettings({ indicator, onEdit, onSave, onClose }: {
  indicator: Indicator; onEdit: (own: OwnIndicator) => void; onSave: (i: Indicator) => void; onClose: () => void;
}) {
  const type = indicatorType(indicator.type);
  const [params, setParams] = useState(indicator.params.map(String));
  const [color, setColor] = useState(indicator.color);
  const values = params.map(Number);
  const valid = values.every((v, i) => params[i].trim() !== "" && (type.own ? Number.isFinite(v) : type.params[i].decimal ? v > 0 : Number.isInteger(v) && v >= 1 && v <= 1000));
  return (
    <Dialog title={sayOf(type, type.name)} onClose={onClose}>
      <form className="flex flex-col gap-3 p-4" onSubmit={(e) => { e.preventDefault(); if (valid) onSave({ ...indicator, params: values, color }); }}>
        {type.params.map((p, i) => (
          <label key={p.label} className="flex items-center justify-between gap-4 text-sm">
            {sayOf(type, p.label)}
            <input className={`${inputClass} max-w-28`} type="number" min={type.own ? undefined : p.decimal ? 0.1 : 1} max={type.own ? undefined : 1000} step={type.own ? "any" : p.decimal ? 0.1 : 1}
              value={params[i]} autoFocus={i === 0} onChange={(e) => setParams(params.map((v, n) => (n === i ? e.target.value : v)))} />
          </label>
        ))}
        <div className="flex items-center justify-between gap-4 text-sm">
          {t("Color")}
          <ColorPicker value={color} onChange={setColor} count={8} />
        </div>
        <div className="mt-2 flex items-center justify-between">
          {type.own && <Button className="-ml-2.5" onClick={() => onEdit(type.own!)}><Icon name="pencil" size={16} />{t("Edit the calculation")}</Button>}
          <PrimaryButton type="submit" disabled={!valid} className="ml-auto">{t("Save")}</PrimaryButton>
        </div>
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
