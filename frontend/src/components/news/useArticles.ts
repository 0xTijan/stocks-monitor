import { useCallback, useEffect, useRef, useState } from "react";
import { loadNewsOverview, saveUserData } from "@/lib/api";
import { NewsOverview, NewsVisit, nextVisit } from "@/lib/articles";
import { Language } from "@/lib/language";

/** The backend looks for news by itself, every hour. This only asks what there is. */
const LOOK_EVERY_MS = 5 * 60_000;

/** When the user last looked at the news, and how many came since */
export function useArticles({ ready, isOpen, language }: { ready: boolean; /** The News page */ isOpen: boolean; language: Language }) {
  const [visit, setVisit] = useState<NewsVisit | null>(null);
  const [overview, setOverview] = useState<{ since: string | undefined; found: NewsOverview } | null>(null);
  const current = useRef<NewsVisit | null>(null);
  const change = useCallback((next: NewsVisit) => { current.current = next; setVisit(next); saveUserData("newsVisit", next).catch(() => {}); }, []);
  /** On the very first visit nothing is new, or everything would be */
  const load = useCallback((saved: NewsVisit | undefined) => {
    if (saved) { current.current = saved; setVisit(saved); }
    else { const now = new Date().toISOString(); change({ since: now, last: now }); }
  }, [change]);

  const isLoaded = visit !== null;
  useEffect(() => {
    if (!ready || !isOpen || !isLoaded) return;
    change(nextVisit(current.current!, new Date()));
    return () => change({ ...current.current!, last: new Date().toISOString() });
  }, [ready, isOpen, isLoaded, change]);

  const since = isOpen ? visit?.since : visit?.last;
  const reload = useCallback(() => loadNewsOverview(language, since).then((found) => setOverview({ since, found }), () => {}), [language, since]);
  useEffect(() => {
    if (!ready || !since) return;
    const look = () => { if (!document.hidden) reload(); };
    look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [ready, since, reload]);
  return {
    since: visit?.since, overview: overview?.found ?? null, reload, load,
    /** An answer for the visit before would count what was already seen */
    count: !isOpen && overview?.since === since ? overview?.found.new ?? 0 : 0,
  };
}
