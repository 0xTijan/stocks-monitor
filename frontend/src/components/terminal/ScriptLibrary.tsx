"use client";

import { ReactNode, useMemo, useState } from "react";
import { simple, t } from "@/lib/language";
import { Kind, KINDS, library, LibraryScript, Topic, TOPICS } from "@/lib/library";
import { OwnScript } from "@/lib/own";
import { Country } from "@/lib/script";
import { highlight } from "./highlight";
import { CopyButton, Delete, SaveScript } from "./OwnDialogs";
import { Button, Dialog, Icon, inputClass, PrimaryButton } from "./ui";

const kindName = (kind: Kind) => KINDS.find(([k]) => k === kind)![1];

/** A script of the library or of the user, with its texts in the chosen language */
interface Shown { id: string; kind: Kind | "mine"; title: string; about: string; label: string; topics: Topic[]; code: string; search: string; own?: OwnScript }

const ready = (s: LibraryScript): Shown => {
  const topics = TOPICS.filter(([topic]) => s.topics.includes(topic)).map(([, name]) => name);
  // the language of the page and English can both be searched
  const search = simple([...[s.title, s.about, kindName(s.kind), ...topics].flatMap((x) => [x, t(x)]), s.code].join(" "));
  return { id: s.title, kind: s.kind, title: t(s.title), about: t(s.about), label: t(kindName(s.kind)), topics: s.topics, code: s.code, search };
};
const mine = (s: OwnScript): Shown =>
  ({ id: s.id, kind: "mine", title: s.name, about: s.about, label: t("My scripts"), topics: [], code: s.code, search: simple(`${s.name} ${s.about} ${t("My scripts")} ${s.code}`), own: s });

/** Ready scripts, and those of the user, to search, read and run */
export default function ScriptLibrary({ business, only, symbol, hasScript, own, onOwn, onPick, onClose }: {
  /** Scripts about the business come first */ business: boolean; only: Country | null; symbol: string; hasScript: boolean; own: OwnScript[]; onOwn: (all: OwnScript[]) => void; /** `name` is set for a script of the user */ onPick: (code: string, run: boolean, name?: string) => void; onClose: () => void;
}) {
  const scripts = useMemo(() => [...own.map(mine), ...library(only, symbol, business).map(ready)], [own, only, symbol, business]);
  const topics = business ? [...TOPICS].sort(([a], [b]) => Number(b === "value") - Number(a === "value")) : TOPICS;
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Shown["kind"] | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [editing, setEditing] = useState<OwnScript | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const words = simple(query).split(/\s+/).filter(Boolean);
  const found = scripts.filter((s) => words.every((w) => s.search.includes(w)));
  const inKind = found.filter((s) => !kind || s.kind === kind);
  const shown = inKind.filter((s) => !topic || s.topics.includes(topic));
  // on a wide screen there is always one to read
  const open = shown.find((s) => s.id === picked);
  const read = open ?? shown[0];
  const pick = (s: Shown, run: boolean) => onPick(s.code, run, s.own?.name);
  const reset = () => { setQuery(""); setKind(null); setTopic(null); };

  const filter = <T extends string>(label: string, all: ReactNode, names: [T, string, number][], value: T | null, set: (v: T | null) => void) => (
    <div role="group" aria-label={label} className="flex gap-1 max-md:-mx-4 max-md:overflow-x-auto max-md:px-4 max-md:[scrollbar-width:none] md:flex-wrap">
      <Button active={value === null} className="h-8!" onClick={() => set(null)}>{all}</Button>
      {names.map(([key, name, count]) => (
        <Button key={key} active={value === key} disabled={count === 0 && value !== key} className="h-8!" onClick={() => set(value === key ? null : key)}>
          {name}<span className="text-xs opacity-75">{count}</span>
        </Button>
      ))}
    </div>
  );

  return (
    <Dialog title={t("Script library")} size="max-w-5xl" onClose={onClose}>
      <div className={`shrink-0 space-y-2 border-b border-line px-4 py-3 ${open ? "max-md:hidden" : ""}`}>
        <form onSubmit={(e) => { e.preventDefault(); if (read) pick(read, true); }}>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={inputClass}
            aria-label={t("Search the scripts, for example RSI or breakout")} placeholder={t("Search the scripts, for example RSI or breakout")} />
        </form>
        {filter(t("Kind of script"), t("All scripts"), [["mine", t("My scripts"), own.length === 0 ? 0 : found.filter((s) => s.kind === "mine").length], ...KINDS.map(([k, name]): [Kind, string, number] => [k, t(name), found.filter((s) => s.kind === k).length])], kind, (next) => { setKind(next); if (next === "mine") setTopic(null); })}
        {kind !== "mine" && filter(t("Topic"), t("All topics"), topics.map(([k, name]) => [k, t(name), inKind.filter((s) => s.topics.includes(k)).length]), topic, setTopic)}
      </div>
      {editing && <SaveScript code={editing.code} script={editing} all={own} onClose={() => setEditing(null)}
        onSave={(s) => { onOwn(own.map((x) => (x.id === s.id ? s : x))); setEditing(null); }} />}
      <p role="status" className="sr-only">{t("{n} scripts", { n: shown.length })}</p>
      {shown.length === 0 ? (
        <div className="px-4 py-12 text-center text-sm text-muted">
          <p>{t("No script matches.")}</p>
          <Button className="mx-auto mt-3 border border-line text-ink" onClick={reset}>{t("Show all scripts")}</Button>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 md:h-[60dvh]">
          <ul aria-label={t("Scripts")} className={`min-h-0 w-full overflow-y-auto p-2 md:w-[42%] md:border-r md:border-line ${open ? "max-md:hidden" : ""}`}>
            {shown.map((s) => (
              <li key={s.id}>
                <button type="button" aria-current={s === read} onClick={() => setPicked(s.id)} onDoubleClick={() => pick(s, true)}
                  className={`block w-full rounded-lg px-3 py-2 text-left hover:bg-ink/8 ${s === read ? "md:bg-ink/8" : ""}`}>
                  <span className="flex items-baseline justify-between gap-3"><span className="font-medium">{s.title}</span>{!kind && <span className="shrink-0 text-xs text-muted">{s.label}</span>}</span>
                  <span className="mt-0.5 line-clamp-2 text-xs text-muted">{s.about}</span>
                </button>
              </li>
            ))}
          </ul>
          {read && (
            <section aria-label={read.title} className={`min-h-0 min-w-0 flex-1 flex-col ${open ? "flex" : "hidden md:flex"}`}>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <Button className="-ml-2.5 mb-2 md:hidden" onClick={() => setPicked(null)}><span className="rotate-90"><Icon name="down" size={16} /></span>{t("Back to the list")}</Button>
                <h3 className="font-display text-xl font-semibold">{read.title}</h3>
                <p className="mt-1 text-xs text-muted">{[read.label, ...TOPICS.filter(([k]) => read.topics.includes(k)).map(([, name]) => t(name))].join(" · ")}</p>
                <p className="mt-3 max-w-prose text-sm leading-relaxed">{read.about}</p>
                <pre className="mt-4 whitespace-pre-wrap rounded-lg border border-line bg-raised p-3 font-mono text-sm leading-relaxed [overflow-wrap:anywhere]">{highlight(read.code)}</pre>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line px-4 py-3">
                <PrimaryButton onClick={() => pick(read, true)}><Icon name="play" size={14} filled />{t("Run")}</PrimaryButton>
                <Button className="border border-line" onClick={() => pick(read, false)}>{t("Only put in the editor")}</Button>
                <CopyButton key={read.id} code={read.code} />
                {read.own && <Button onClick={() => setEditing(read.own!)}><Icon name="pencil" size={16} />{t("Edit the name")}</Button>}
                {read.own && <Delete open={deleting === read.id} setOpen={(on) => setDeleting(on ? read.id : null)} onDelete={() => { setPicked(null); onOwn(own.filter((s) => s.id !== read.id)); if (own.length === 1) setKind(null); }} />}
                {hasScript && <span className="text-xs text-muted">{t("This replaces the script in the editor.")}</span>}
              </div>
            </section>
          )}
        </div>
      )}
    </Dialog>
  );
}
