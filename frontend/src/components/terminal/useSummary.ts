import { useEffect, useMemo, useRef, useState } from "react";
import { writeSummary } from "@/lib/ai";
import { loadUserData, saveUserData } from "@/lib/api";
import { factsText, look, Looked, Sources, strangeNumbers } from "@/lib/facts";
import { getLanguage, Language } from "@/lib/language";
import { track } from "@/lib/portfolio";
import { Known } from "@/lib/suggest";

/** What the AI wrote about the last trading day. Only the newest one is kept. */
export interface Summary { date: string; /** When it was written */ at: string; /** What the portfolio was worth then */ key: string; language: Language; text: string; looked: Looked[]; strange?: string[] }

/** The exchanges are closed by then, so the prices of the day are final */
const isOver = (date: string, at: string | Date) => new Date(at) >= new Date(`${date}T17:00:00`);

/** Once for each trading day, and once more in the evening if it was written while the exchange was open */
const isDue = (s: Summary | null, date: string, key: string) =>
  !s || s.date < date || s.language !== getLanguage() || (s.date === date && s.key !== key && !isOver(date, s.at) && isOver(date, new Date()));

/** Writes the summary when the app is open and has new prices. It waits while the user talks with the AI. */
export function useSummary({ ready, busy, saved, onSaved, sources, known }: {
  /** The model is there, and prices and news are up to date */ ready: boolean; busy: boolean; saved: Summary | null; onSaved: (s: Summary) => void; sources: Sources; known: Known;
}) {
  const [draft, setDraft] = useState("");
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [again, setAgain] = useState(0);
  const wanted = useRef(false);
  const now = useRef({ saved, onSaved, sources, known });
  useEffect(() => { now.current = { saved, onSaved, sources, known }; });

  const { portfolio } = sources;
  const { date, key } = useMemo(() => {
    const all = portfolio && track(portfolio, portfolio.portfolios.map((p) => p.id));
    return all ? { date: all.dates[all.last], key: `${all.dates[all.last]} ${all.values[all.last].toFixed(2)}` } : { date: null, key: "" };
  }, [portfolio]);
  const language = getLanguage();

  useEffect(() => {
    if (!ready || busy || !date) return;
    const control = new AbortController();
    const { signal } = control;
    // the news of the scripts come first, they are part of it
    const timer = setTimeout(async () => {
      const { sources, known, onSaved } = now.current;
      if (!wanted.current && !isDue(now.current.saved, date, key)) return;
      try {
        if (!wanted.current) {
          // perhaps another device has written it already
          const other = ((await loadUserData()).summary as Summary | undefined) ?? null;
          if (signal.aborted) return;
          if (!isDue(other, date, key)) { onSaved(other!); return; }
        }
        setWriting(true);
        setDraft("");
        setError(null);
        const looked = [await look("today", { ...sources, shown: null }, false)];
        signal.throwIfAborted();
        if (looked[0].problem) throw new Error(looked[0].problem);
        const text = await writeSummary({ known, looked, signal, onText: setDraft });
        signal.throwIfAborted();
        const strange = strangeNumbers(text, factsText(looked[0]), true);
        const next: Summary = { date, at: new Date().toISOString(), key, language, text, looked, ...(strange.length > 0 && { strange }) };
        wanted.current = false;
        onSaved(next);
        await saveUserData("summary", next);
      } catch (e) {
        if (signal.aborted) return;
        wanted.current = false;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!signal.aborted) setWriting(false);
      }
    }, 1500);
    return () => { clearTimeout(timer); control.abort(); setWriting(false); };
  }, [ready, busy, date, key, language, again]);

  const current = saved && saved.date === date && saved.language === language ? saved : null;
  return {
    current, draft, writing, error,
    /** The prices or entries are others than when it was written */
    isOld: current !== null && current.key !== key,
    write: ready ? () => { wanted.current = true; setAgain((n) => n + 1); } : undefined,
  };
}
export type DaySummaryState = ReturnType<typeof useSummary>;
