"use client";

import { useMemo, useRef, useState } from "react";
import { complete, Definition } from "@/lib/evaluator";
import { t } from "@/lib/language";
import { bare, copyText, ownIn, ownIndicators, OwnIndicator, OwnScript } from "@/lib/own";
import { canWatch } from "@/lib/news";
import { newId } from "@/lib/script";
import { Known } from "@/lib/suggest";
import { FollowSelect } from "./NewsDialog";
import CodeField, { useCheck } from "./CodeField";
import { Button, Dialog, Icon, inputClass, PrimaryButton } from "./ui";

/** Copies a script together with the user's own indicators that it needs */
export function CopyButton({ code, definition, compact }: { code: string; /** It has no command */ definition?: boolean; compact?: boolean }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  const copy = async () => {
    const end = "\nCHART";
    const all = await complete(definition ? code + end : code).catch(() => code);
    setState((await copyText(definition && all.endsWith(end) ? all.slice(0, -end.length) : all)) ? "done" : "failed");
    setTimeout(() => setState(""), 2500);
  };
  const text = state === "done" ? t("Copied") : state === "failed" ? t("The browser did not allow it") : t("Copy");
  return (
    <Button disabled={!code.trim()} onClick={copy} aria-label={text} title={t("Copy, with your own indicators that it uses")}>
      <Icon name={state === "done" ? "check" : "copy"} size={16} /><span aria-live="polite" className={compact && !state ? "max-md:hidden" : ""}>{text}</span>
    </Button>
  );
}

const fromDefinition = ({ name, code, params, drawable }: Definition, about = "", id = newId()): OwnIndicator =>
  ({ id, name, about, code, params: params.map((p) => ({ name: p.name, value: p.value ?? null })), drawable });

/** Makes or changes an indicator of the user */
export function IndicatorEditor({ indicator, code = "", known, canAdd, onSave, onDelete, onClose }: {
  indicator?: OwnIndicator; /** To start with */ code?: string; known: Known; /** There is a chart to add it to */ canAdd: boolean;
  onSave: (all: OwnIndicator[], add: OwnIndicator | null) => void; onDelete: () => void; onClose: () => void;
}) {
  const [value, setValue] = useState(indicator?.code ?? code);
  const [about, setAbout] = useState(indicator?.about ?? "");
  const [deleting, setDeleting] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const others = useMemo(() => known.own.filter((x) => x.id !== indicator?.id), [known.own, indicator]);
  const knownHere = useMemo(() => ({ ...known, own: others }), [known, others]);
  const hasCommand = /\b(FILTER|SORT|GROUP|CHART|BACKTEST)\b/.test(bare(value));
  const checked = useCheck(value, knownHere, (code) => (hasCommand ? code : `${code}\nCHART(items=[stocks])`));
  // the last one is what the ones before it are for
  const found = !hasCommand && checked && !checked.error ? checked.definitions : [];
  const main = found.find((d) => d.name === indicator?.name) ?? found.at(-1);
  const fresh = found.filter((d) => d === main || !others.some((o) => o.name === d.name && o.code === d.code));
  const taken = fresh.find((d) => others.some((o) => o.name === d.name));
  const users = indicator ? others.filter((o) => ownIn(o.code).some((x) => x.id === indicator.id)) : [];
  const save = (add: boolean) => {
    const made = fresh.map((d) => (d === main ? fromDefinition(d, about.trim(), indicator?.id) : fromDefinition(d)));
    const mine = made.find((m) => m.name === main!.name)!;
    const rest = made.filter((m) => m !== mine);
    const all = indicator ? ownIndicators().map((o) => (o.id === indicator.id ? mine : o)) : [...ownIndicators(), mine];
    onSave([...all, ...rest], add ? mine : null);
  };
  const problem = hasCommand ? t("Write only the calculation here, without commands such as CHART or FILTER.")
    : taken ? t("You already have an indicator with the name {name}.", { name: taken.name })
    : main && !main.drawable ? t("You can use it in scripts. For the menu of indicators it needs a value for every candle, and a usual number for each setting, for example n=14.") : null;
  const ready = main && !taken;
  return (
    <Dialog title={indicator ? indicator.name : t("New indicator")} size="max-w-2xl" onClose={onClose}>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-4 text-sm">
        <p className="text-muted">{t("Write a name, its settings in brackets, and after = what to calculate. Settings can have a usual number. Then use the name in every script, and on the chart.")}</p>
        <CodeField value={value} known={knownHere} checked={hasCommand ? null : checked} area={area} label={t("Calculation")} placeholder="squeeze(n=13) = BBWP(n, 252) < 20"
          className="min-h-36 shrink-0 rounded-lg border border-line focus-within:border-accent" onChange={setValue} />
        <label className="flex flex-col gap-1">{t("What it is for (optional)")}
          <input className={inputClass} value={about} maxLength={200} onChange={(e) => setAbout(e.target.value)} />
        </label>
        {problem && <p role="status" className={taken || hasCommand ? "text-down" : "text-muted"}>{problem}</p>}
        {(deleting || (main && main.name !== indicator?.name)) && users.length > 0 && <p role="status" className="text-down">{t("These use it and will stop working: {names}", { names: users.map((u) => u.name).join(", ") })}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {canAdd && !indicator && <PrimaryButton disabled={!ready || !main.drawable} onClick={() => save(true)}>{t("Save and add to the chart")}</PrimaryButton>}
          {canAdd && !indicator ? <Button className="border border-line" disabled={!ready} onClick={() => save(false)}>{t("Only save")}</Button>
            : <PrimaryButton disabled={!ready} onClick={() => save(false)}>{t("Save")}</PrimaryButton>}
          {indicator && <CopyButton code={value} definition />}
          {indicator && <Delete open={deleting} setOpen={setDeleting} onDelete={onDelete} />}
        </div>
      </div>
    </Dialog>
  );
}

/** Asks once more */
export function Delete({ open, setOpen, onDelete }: { open: boolean; setOpen: (open: boolean) => void; onDelete: () => void }) {
  return open ? (
    <span className="ml-auto flex gap-1">
      <Button className="border border-down/60 font-semibold text-down" onClick={onDelete}>{t("Delete")}</Button>
      <Button onClick={() => setOpen(false)}>{t("Keep")}</Button>
    </span>
  ) : <Button className="ml-auto text-down" onClick={() => setOpen(true)}><Icon name="trash" size={16} />{t("Delete")}</Button>;
}

/** Gives a script a name, to keep it in the library */
export function SaveScript({ code, script, last, all, onSave, onClose }: {
  code: string; /** To rename */ script?: OwnScript; /** Name of the one that was opened before */ last?: string; all: OwnScript[]; onSave: (script: OwnScript) => void; onClose: () => void;
}) {
  const before = script ?? all.find((s) => s.name === last);
  const [name, setName] = useState(before?.name ?? "");
  const [about, setAbout] = useState(before?.about ?? "");
  const [watch, setWatch] = useState(before?.watch);
  const [list, setList] = useState(!!before?.list);
  const [report, setReport] = useState(!!before?.report);
  const same = all.find((s) => s.id !== script?.id && s.name.toLowerCase() === name.trim().toLowerCase());
  return (
    <Dialog title={script ? t("Edit the name") : t("Save the script")} onClose={onClose}>
      <form className="flex flex-col gap-3 p-4 text-sm" onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && !(script && same)) onSave({ id: script?.id ?? same?.id ?? newId(), name: name.trim(), about: about.trim(), code, ...(canWatch(code) && { ...(watch && { watch }), ...(list && { list }), ...(report && { report }) }) });
      }}>
        <label className="flex flex-col gap-1">{t("Name")}<input className={inputClass} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label className="flex flex-col gap-1">{t("What it is for (optional)")}<input className={inputClass} value={about} maxLength={300} onChange={(e) => setAbout(e.target.value)} /></label>
        {canWatch(code) && <label className="flex flex-col gap-1">{t("News after every price update")}<FollowSelect value={watch} name={name} onChange={setWatch} /></label>}
        {canWatch(code) && ([[t("As a list of companies"), t("The list next to the chart then always shows what the script finds."), list, setList], [t("On the portfolio page"), t("Its results are shown there as a report."), report, setReport]] as const).map(([title, text, on, set]) => (
          <label key={title} className="flex cursor-pointer items-center justify-between gap-4"><span>{title}<span className="block text-xs text-muted">{text}</span></span>
            <input type="checkbox" role="switch" className="switch shrink-0" checked={on} onChange={(e) => set(e.target.checked)} /></label>
        ))}
        {same && <p role="status" className={script ? "text-down" : "text-muted"}>{script ? t("You already have a script with this name.") : t("You already have a script with this name. This one will replace it.")}</p>}
        <PrimaryButton type="submit" disabled={!name.trim() || (!!script && !!same)} className="self-end">{same && !script ? t("Replace") : t("Save")}</PrimaryButton>
      </form>
    </Dialog>
  );
}
