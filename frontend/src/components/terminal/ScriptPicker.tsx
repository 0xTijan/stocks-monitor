"use client";

import { ReactNode, useMemo } from "react";
import { t } from "@/lib/language";
import { library } from "@/lib/library";
import { canWatch } from "@/lib/news";
import { OwnScript } from "@/lib/own";
import { Country, newId } from "@/lib/script";
import { Button, Dialog, Icon } from "./ui";

/** Chooses scripts that fill a list of companies, or that are shown on the portfolio page */
export default function ScriptPicker({ use, scripts, only, symbol, onScripts, onAdded, onEditor, business, onClose }: {
  /** Scripts about the business come first */ business: boolean; use: "list" | "report"; scripts: OwnScript[]; only: Country | null; symbol: string;
  onScripts: (all: OwnScript[]) => void; onAdded: (script: OwnScript) => void; onEditor: () => void; onClose: () => void;
}) {
  const mine = scripts.filter((s) => canWatch(s.code));
  const ready = useMemo(() => library(only, symbol, business).filter((s) => s.kind === (use === "list" ? "find" : "portfolio") && canWatch(s.code)), [only, symbol, use, business])
    .filter((s) => !scripts.some((x) => x.code === s.code));
  const set = (script: OwnScript, on: boolean) => {
    const next: OwnScript = { ...script, [use]: on || undefined };
    onScripts(scripts.some((s) => s.id === script.id) ? scripts.map((s) => (s.id === script.id ? next : s)) : [...scripts, next]);
    if (on) onAdded(next);
  };
  const free = (name: string) => {
    for (let n = 1; ; n++) {
      const next = n === 1 ? name : `${name} ${n}`;
      if (!scripts.some((s) => s.name.toLowerCase() === next.toLowerCase())) return next;
    }
  };
  const row = (key: string, name: string, about: string, button: ReactNode) => (
    <li key={key} className="flex items-center gap-3 py-2.5">
      <div className="min-w-0 flex-1"><p className="font-medium">{name}</p>{about && <p className="text-xs text-muted">{about}</p>}</div>
      {button}
    </li>
  );
  return (
    <Dialog title={use === "list" ? t("A list that fills itself") : t("Reports of the portfolio")} size="max-w-xl" onClose={onClose}>
      <div className="min-h-0 overflow-y-auto p-4 text-sm">
        <p className="text-muted">{use === "list"
          ? t("A script decides which companies are on the list. It runs again with every price update, so the list is always up to date.")
          : t("A script with the word portfolio shows what you want to know about your own companies. It runs again with every price update.")}</p>
        {mine.length > 0 && (
          <section className="mt-4">
            <h3 className="font-display text-base font-semibold">{t("My scripts")}</h3>
            <ul className="divide-y divide-line">{mine.map((s) => row(s.id, s.name, s.about,
              <input type="checkbox" role="switch" className="switch" aria-label={s.name} checked={!!s[use]} onChange={(e) => set(s, e.target.checked)} />))}</ul>
          </section>
        )}
        <section className="mt-4">
          <h3 className="font-display text-base font-semibold">{t("Ready ones")}</h3>
          <p className="text-xs text-muted">{t("They are also saved to your scripts, where you can change them.")}</p>
          <ul className="divide-y divide-line">{ready.map((s) => row(s.title, t(s.title), t(s.about),
            <Button className="border border-line" aria-label={`${t("Add")}: ${t(s.title)}`} onClick={() => set({ id: newId(), name: free(t(s.title)), about: t(s.about), code: s.code }, true)}>{t("Add")}</Button>))}</ul>
        </section>
        <Button className="mt-4 border border-line" onClick={onEditor}><Icon name="code" size={16} />{t("Write my own")}</Button>
      </div>
    </Dialog>
  );
}
