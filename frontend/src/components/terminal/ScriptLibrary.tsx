"use client";

import { ReactNode, useMemo, useState } from "react";
import { simple, t } from "@/lib/language";
import { Kind, KINDS, library, LibraryScript, Topic, TOPICS } from "@/lib/library";
import { Country } from "@/lib/script";
import { highlight } from "./highlight";
import { Button, Dialog, Icon, inputClass, PrimaryButton } from "./ui";

const kindName = (kind: Kind) => KINDS.find(([k]) => k === kind)![1];

/** In the title, the explanation, the topics or the code. The language of the page and English both count. */
const matches = (s: LibraryScript, words: string[]) => {
  const topics = TOPICS.filter(([topic]) => s.topics.includes(topic)).map(([, name]) => name);
  const text = simple([...[s.title, s.about, kindName(s.kind), ...topics].flatMap((x) => [x, t(x)]), s.code].join(" "));
  return words.every((w) => text.includes(w));
};

/** Ready scripts to search, read and run */
export default function ScriptLibrary({ only, symbol, hasScript, onPick, onClose }: {
  only: Country | null; symbol: string; hasScript: boolean; onPick: (code: string, run: boolean) => void; onClose: () => void;
}) {
  const scripts = useMemo(() => library(only, symbol), [only, symbol]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [picked, setPicked] = useState<LibraryScript | null>(null);

  const words = simple(query).split(/\s+/).filter(Boolean);
  const found = scripts.filter((s) => matches(s, words));
  const inKind = found.filter((s) => !kind || s.kind === kind);
  const shown = inKind.filter((s) => !topic || s.topics.includes(topic));
  // on a wide screen there is always one to read
  const open = picked && shown.includes(picked) ? picked : null;
  const read = open ?? shown[0];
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
        <form onSubmit={(e) => { e.preventDefault(); if (read) onPick(read.code, true); }}>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} className={inputClass}
            aria-label={t("Search the scripts, for example RSI or breakout")} placeholder={t("Search the scripts, for example RSI or breakout")} />
        </form>
        {filter(t("Kind of script"), t("All scripts"), KINDS.map(([k, name]) => [k, t(name), found.filter((s) => s.kind === k).length]), kind, setKind)}
        {filter(t("Topic"), t("All topics"), TOPICS.map(([k, name]) => [k, t(name), inKind.filter((s) => s.topics.includes(k)).length]), topic, setTopic)}
      </div>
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
              <li key={s.title}>
                <button type="button" aria-current={s === read} onClick={() => setPicked(s)} onDoubleClick={() => onPick(s.code, true)}
                  className={`block w-full rounded-lg px-3 py-2 text-left hover:bg-ink/8 ${s === read ? "md:bg-ink/8" : ""}`}>
                  <span className="flex items-baseline justify-between gap-3"><span className="font-medium">{t(s.title)}</span>{!kind && <span className="shrink-0 text-xs text-muted">{t(kindName(s.kind))}</span>}</span>
                  <span className="mt-0.5 line-clamp-2 text-xs text-muted">{t(s.about)}</span>
                </button>
              </li>
            ))}
          </ul>
          {read && (
            <section aria-label={t(read.title)} className={`min-h-0 min-w-0 flex-1 flex-col ${open ? "flex" : "hidden md:flex"}`}>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <Button className="-ml-2.5 mb-2 md:hidden" onClick={() => setPicked(null)}><span className="rotate-90"><Icon name="down" size={16} /></span>{t("Back to the list")}</Button>
                <h3 className="font-display text-xl font-semibold">{t(read.title)}</h3>
                <p className="mt-1 text-xs text-muted">{[kindName(read.kind), ...TOPICS.filter(([k]) => read.topics.includes(k)).map(([, name]) => name)].map((x) => t(x)).join(" · ")}</p>
                <p className="mt-3 max-w-prose text-sm leading-relaxed">{t(read.about)}</p>
                <pre className="mt-4 whitespace-pre-wrap rounded-lg border border-line bg-raised p-3 font-mono text-sm leading-relaxed [overflow-wrap:anywhere]">{highlight(read.code)}</pre>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line px-4 py-3">
                <PrimaryButton onClick={() => onPick(read.code, true)}><Icon name="play" size={14} filled />{t("Run")}</PrimaryButton>
                <Button className="border border-line" onClick={() => onPick(read.code, false)}>{t("Only put in the editor")}</Button>
                {hasScript && <span className="text-xs text-muted">{t("This replaces the script in the editor.")}</span>}
              </div>
            </section>
          )}
        </div>
      )}
    </Dialog>
  );
}
