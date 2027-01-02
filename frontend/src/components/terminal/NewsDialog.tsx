"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/lib/format";
import { t } from "@/lib/language";
import { canWatch, News, NewsItem } from "@/lib/news";
import { OwnScript } from "@/lib/own";
import MyArticles, { MyArticlesProps } from "../news/MyArticles";
import Logo from "./Logo";
import { Button, Dialog, Icon, inputClass } from "./ui";

/** When to tell about a script */
export function FollowSelect({ value, name, onChange, className = "" }: { value: OwnScript["watch"]; /** Of the script */ name: string; onChange: (watch: OwnScript["watch"]) => void; className?: string }) {
  return (
    <select value={value ?? ""} aria-label={t("News from {name}", { name })} className={`${inputClass} ${className}`}
      onChange={(e) => onChange((e.target.value || undefined) as OwnScript["watch"])}>
      <option value="">{t("No news")}</option>
      <option value="in">{t("What is new on the list")}</option>
      <option value="both">{t("New and no longer on the list")}</option>
    </select>
  );
}

export interface ScriptNewsProps {
  items: NewsItem[]; states: News["scripts"]; running: boolean; scripts: OwnScript[]; nameOf: (symbol: string) => string;
  onScripts: (all: OwnScript[]) => void; onRead: () => void; onPick: (symbol: string) => void; onRun: (code: string) => void; onEditor: () => void;
}

/** What is new about the companies of the user, and in the results of the scripts that they follow */
export default function NewsDialog({ mine, onClose, ...news }: ScriptNewsProps & { mine: MyArticlesProps; onClose: () => void }) {
  const unread = news.items.filter((i) => !i.read).length;
  const [shown, setShown] = useState<"companies" | "scripts">(mine.unread.length === 0 && unread > 0 ? "scripts" : "companies");
  const tabs = [["companies", "Your companies", mine.unread.length], ["scripts", "Your scripts", unread]] as const;
  return (
    <Dialog title={t("What’s new")} size="max-w-2xl" tall onClose={onClose}>
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-3 py-2" role="group" aria-label={t("Kind of news")}>
        {tabs.map(([id, name, count]) => (
          <button key={id} type="button" aria-pressed={id === shown} onClick={() => setShown(id)} className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm hover:bg-ink/8 ${id === shown ? "bg-selected font-semibold" : "text-muted"}`}>
            {t(name)}{id !== shown && count > 0 && <span className="text-xs text-accent">{count}</span>}
          </button>
        ))}
      </div>
      <div key={shown} className="min-h-0 flex-1 overflow-y-auto p-4 text-sm max-md:p-3">{shown === "companies" ? <MyArticles {...mine} /> : <ScriptNews {...news} />}</div>
    </Dialog>
  );
}

export function ScriptNews({ items, states, running, scripts, nameOf, onScripts, onRead, onPick, onRun, onEditor }: ScriptNewsProps) {
  // opening the window counts as reading, but what was new stays marked until it closes
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    const unread = items.filter((i) => !i.read);
    if (unread.length === 0) return;
    setFresh((old) => new Set([...old, ...unread.map((i) => i.id)]));
    onRead();
  }, [items, onRead]);

  const [older, setOlder] = useState(false);
  const all = [...new Set(items.map((i) => i.date))];
  const days = older ? all : all.slice(0, 5);
  const lists = scripts.filter((s) => canWatch(s.code));
  const symbols = (title: string, all: string[], gone = false) => all.length > 0 && (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className={`mr-1 text-xs font-semibold ${gone ? "text-muted" : "text-up"}`}>{title}</span>
      {all.map((s) => (
        <button key={s} type="button" title={nameOf(s)} onClick={() => onPick(s)}
          className={`flex h-8 items-center gap-1.5 rounded-full border border-line pr-2.5 text-sm hover:bg-ink/8 ${s.includes("/") ? "pl-2.5" : "pl-1"} ${gone ? "text-muted" : ""}`}>
          {!s.includes("/") && <Logo symbol={s} size={22} />}{s}
        </button>
      ))}
    </div>
  );

  return (
    <>
        {days.length === 0 && (
          <p className="py-4 text-muted">{running ? t("Running your scripts…") : lists.some((s) => s.watch) ? t("Nothing has changed yet. The scripts run again after every price update.") : t("Get news when a company starts to match one of your scripts.")}</p>
        )}
        {days.map((day) => (
          <section key={day} className="mb-5">
            <h3 className="mb-2 text-xs font-semibold text-muted">{formatDate(day)}</h3>
            <ul className="space-y-2">
              {items.filter((i) => i.date === day).map((i) => {
                const script = scripts.find((s) => s.id === i.script);
                return (
                  <li key={i.id} className="rounded-xl border border-line px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      {fresh.has(i.id) && <span className="size-2 shrink-0 rounded-full bg-accent"><span className="sr-only">{t("Unread")}</span></span>}
                      <h4 className="min-w-0 flex-1 truncate font-semibold">{script?.name ?? i.name}</h4>
                      {script && <Button className="-my-1 -mr-1.5 h-8!" onClick={() => onRun(script.code)}>{t("Whole list")}</Button>}
                    </div>
                    {symbols(t("New"), i.in)}
                    {symbols(t("No longer"), i.out, true)}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        {days.length < all.length && <Button className="mb-5 border border-line" onClick={() => setOlder(true)}>{t("Show older news")}</Button>}

        <section className="border-t border-line pt-4">
          <h3 className="font-display text-base font-semibold">{t("Scripts you follow")}</h3>
          {lists.length === 0 ? (
            <>
              <p className="mt-1 text-muted">{t("First save a script that finds companies, with FILTER or SORT. Then choose here if you want news from it.")}</p>
              <Button className="mt-3 border border-line" onClick={onEditor}><Icon name="code" size={16} />{t("Open the script editor")}</Button>
            </>
          ) : (
            <>
              <p className="mt-1 text-muted">{t("They run after every price update, and each trading day is compared with the one before. Days when the app was closed are checked later, up to ten.")}</p>
              <ul className="mt-2 divide-y divide-line">
                {lists.map((s) => {
                  const state = s.watch && states[s.id];
                  return (
                    <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
                      <div className="min-w-40 flex-1">
                        <p className="font-medium">{s.name}</p>
                        {state && (state.error ? <p className="text-xs text-down">{state.error}</p>
                          : <p className="text-xs text-muted">{t("{n} on the list on {date}", { n: state.found.length, date: formatDate(state.date) })}</p>)}
                      </div>
                      <FollowSelect value={s.watch} name={s.name} className="w-auto! max-w-full" onChange={(watch) => onScripts(scripts.map((x) => (x.id === s.id ? { ...x, watch } : x)))} />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
    </>
  );
}
