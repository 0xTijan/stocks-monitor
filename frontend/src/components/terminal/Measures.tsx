"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { evaluate } from "@/lib/evaluator";
import { typed } from "@/lib/format";
import { capital, t, Text } from "@/lib/language";
import { formatLens, Lens, lensName, lensScript, lensValues, Measure, MEASURE_END, MEASURE_START, measureLens } from "@/lib/market";
import { bare } from "@/lib/own";
import { parseNumber, Position } from "@/lib/portfolio";
import { newId } from "@/lib/script";
import { Known } from "@/lib/suggest";
import CodeField, { useCheck } from "./CodeField";
import { Delete } from "./OwnDialogs";
import { Button, Dialog, Icon, IconButton, inputClass, PrimaryButton } from "./ui";

const UNITS: [Lens["unit"], Text][] = [["number", "A number: 15.57"], ["part", "Percent: 4.42%"], ["percent", "A change in percent: +4.42%"]];
/** More would leave no room for the names */
export const MOST_COLUMNS = 3;

/** Makes or changes a measure: a calculation that gives every company one number */
export function MeasureDialog({ measure, code: first = "", known, others, portfolio, onSave, onDelete, onClose }: {
  measure?: Measure; /** To start with */ code?: string; known: Known; others: Measure[]; portfolio: Position[] | undefined;
  onSave: (m: Measure) => void; onDelete: () => void; onClose: () => void;
}) {
  const [name, setName] = useState(measure?.name ?? "");
  const [code, setCode] = useState(measure?.code ?? first);
  const [unit, setUnit] = useState(measure?.unit ?? "number");
  const [middle, setMiddle] = useState(typed(measure?.middle));
  const [lowFirst, setLowFirst] = useState(measure?.lowFirst ?? false);
  const [deleting, setDeleting] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const hasCommand = /\b(FILTER|SORT|GROUP|CHART|BACKTEST)\b/.test(bare(code));
  const checked = useCheck(code, known, (c) => (hasCommand ? c : MEASURE_START + c + MEASURE_END), hasCommand ? "" : MEASURE_START);
  const right = !!checked && !checked.error && !hasCommand;

  // what the companies get, as a check that it means what the user thinks
  const [sample, setSample] = useState<{ code: string; values: [string, number][] } | null>(null);
  useEffect(() => {
    if (!right) return;
    let active = true;
    evaluate(lensScript(code), portfolio).then((r) => active && setSample({ code, values: [...lensValues(r.matching_items ?? [])].sort((a, b) => b[1] - a[1]) }), () => {});
    return () => { active = false; };
  }, [right, code, portfolio]);

  const loss = /^\s*[-−]/.test(middle);
  const size = middle.trim() ? parseNumber(middle.replace(/^\s*[-−]/, "")) : null;
  const wrongMiddle = middle.trim() !== "" && size === null;
  const next: Measure = { id: measure?.id ?? "new", name: name.trim(), code: code.trim(), unit, ...(size !== null && { middle: loss ? -size : size }), ...(lowFirst && { lowFirst }) };
  const taken = others.some((m) => m.name.toLowerCase() === next.name.toLowerCase());
  const ordered = sample?.code === code && right ? (lowFirst ? [...sample.values].reverse() : sample.values) : null;
  const show = ([symbol, value]: [string, number]) => `${symbol} ${formatLens(value, measureLens(next))}`;
  return (
    <Dialog title={measure ? measure.name : t("New measure")} size="max-w-xl" onClose={onClose}>
      <form className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4 text-sm" onSubmit={(e) => { e.preventDefault(); if (right && next.name && !taken && !wrongMiddle) onSave({ ...next, id: measure?.id ?? newId() }); }}>
        <p className="text-muted">{t("A calculation that gives every company one number. Order the market line by it, or make it a column in the lists.")}</p>
        <label className="block"><span className="mb-1 block font-medium">{t("Name")}</span><input className={inputClass} value={name} maxLength={40} placeholder={t("Such as: strength in half a year")} onChange={(e) => setName(e.target.value)} /></label>
        <div><span className="mb-1 block font-medium">{t("Calculation")}</span>
          <CodeField value={code} known={known} checked={hasCommand ? null : checked} area={area} label={t("Calculation")} placeholder="CHANGE(close, 120)"
            className="min-h-24 shrink-0 rounded-lg border border-line focus-within:border-accent" onChange={setCode} /></div>
        {hasCommand && <p role="status" className="text-down">{t("Write only the calculation here, without commands such as CHART or FILTER.")}</p>}
        {ordered && <p role="status" className="text-muted">{ordered.length === 0 ? t("No company has a value.") : `${t("First")}: ${ordered.slice(0, 3).map(show).join(", ")}. ${t("Last")}: ${show(ordered[ordered.length - 1])}.`}</p>}
        <fieldset><legend className="mb-1 font-medium">{t("Better is")}</legend>
          <div className="flex gap-1">{[false, true].map((low) => <Button key={String(low)} active={low === lowFirst} className="border border-line" onClick={() => setLowFirst(low)}>{low ? t("a low number") : t("a high number")}</Button>)}</div></fieldset>
        <div className="flex flex-wrap gap-3">
          <label className="min-w-0 flex-1 basis-40"><span className="mb-1 block font-medium">{t("Show it as")}</span>
            <select className={inputClass} value={unit} onChange={(e) => setUnit(e.target.value as Lens["unit"])}>{UNITS.map(([value, text]) => <option key={value} value={value}>{t(text)}</option>)}</select></label>
          <label className="min-w-0 flex-1 basis-40"><span className="mb-1 block font-medium">{t("Middle (optional)")}</span>
            <input className={`${inputClass} tabular-nums`} autoComplete="off" value={middle} placeholder="0" onChange={(e) => setMiddle(e.target.value)} />
            <span className={`mt-1 block text-xs ${wrongMiddle ? "text-down" : "text-muted"}`}>{wrongMiddle ? t("This is not a number.") : t("Numbers on the better side of it get the color of a gain, the others that of a loss.")}</span></label>
        </div>
        {taken && <p role="status" className="text-down">{t("You already have a measure with this name.")}</p>}
        <div className="flex items-center gap-2">
          <PrimaryButton type="submit" disabled={!right || !next.name || taken || wrongMiddle}>{t("Save")}</PrimaryButton>
          {measure && <Delete open={deleting} setOpen={setDeleting} onDelete={onDelete} />}
        </div>
      </form>
    </Dialog>
  );
}

/** Which measures the lists show */
export function ColumnsDialog({ columns, measures, ready, isClassic, onColumns, onEdit, onClose }: {
  columns: string[]; measures: Measure[]; /** That come with the app */ ready: Lens[]; isClassic: boolean; onColumns: (ids: string[]) => void; /** Null for a new one */ onEdit: (m: Measure | null) => void; onClose: () => void;
}) {
  const lenses = useMemo(() => [...ready, ...measures.map(measureLens)], [ready, measures]);
  return (
    <Dialog title={t("Columns of the lists")} onClose={onClose}>
      <div className="min-h-0 overflow-y-auto p-4 text-sm">
        <p className="text-muted">{t("Choose up to {n}. They stand in the order in which you choose them.", { n: MOST_COLUMNS })}{" "}
          {isClassic ? t("Without any, the lists show the day’s change.") : t("Without any, the lists show what the market line is ordered by.")}</p>
        <ul className="mt-3">
          {lenses.map((l) => {
            const at = columns.indexOf(l.id);
            const own = measures.find((m) => l.id === `own:${m.id}`);
            return (
              <li key={l.id} className="flex flex-wrap items-center">
                {l.part && <h3 className="w-full px-2 pb-1 pt-3 text-xs font-semibold text-muted">{t(l.part)}</h3>}
                <label className={`flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-ink/5 ${at < 0 && columns.length >= MOST_COLUMNS ? "opacity-40" : ""}`}>
                  <input type="checkbox" className="size-4 accent-accent" checked={at >= 0} disabled={at < 0 && columns.length >= MOST_COLUMNS} onChange={() => onColumns(at < 0 ? [...columns, l.id] : columns.filter((c) => c !== l.id))} />
                  <span className="min-w-0 flex-1 truncate">{own ? own.name : capital(lensName(l))}</span>
                  {at >= 0 && columns.length > 1 && <span className="text-xs text-muted">{at + 1}</span>}
                </label>
                {own && <IconButton icon="pencil" size={16} label={`${t("Edit")}: ${own.name}`} onClick={() => onEdit(own)} />}
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          <Button className="border border-line" onClick={() => onEdit(null)}><Icon name="plus" size={16} />{t("New measure")}</Button>
          {columns.length > 0 && <Button onClick={() => onColumns([])}>{t("Remove all")}</Button>}
        </div>
      </div>
    </Dialog>
  );
}
