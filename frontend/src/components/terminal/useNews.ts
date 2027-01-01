import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Instrument, loadTradingDays, saveUserData } from "@/lib/api";
import { canWatch, findNews, keepRead, News, NO_NEWS, visibleNews } from "@/lib/news";
import { OwnIndicator, OwnScript } from "@/lib/own";
import { Position } from "@/lib/portfolio";
import { Country, usesPortfolio } from "@/lib/script";

const LOOK_EVERY_MS = 5 * 60_000;

/** Calls `onNew` when the backend has downloaded prices by itself. `seen` is the last download that the page knows. */
export function useDownloads(seen: { current: number | null }, onNew: () => void) {
  useEffect(() => {
    const look = async () => {
      if (document.hidden) return;
      const { downloaded } = await loadTradingDays().catch(() => ({ downloaded: null }));
      if (downloaded === null || seen.current === null) return; // no answer, or the page is asking itself
      const isNew = downloaded > seen.current;
      seen.current = downloaded;
      if (isNew) onNew();
    };
    const timer = setInterval(look, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", look); // also after the computer was asleep
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [seen, onNew]);
}

/** News from the scripts that the user follows. They run when the page opens, after new prices, and when they change. */
export function useNews({ ready, scripts, own, instruments, only, portfolio, refresh, onNew }: {
  /** Everything is loaded, and the prices are up to date */ ready: boolean; scripts: OwnScript[]; own: OwnIndicator[]; instruments: Instrument[]; only: Country | null;
  portfolio: Position[] | undefined; refresh: number; onNew: (count: number) => void;
}) {
  const [news, setNews] = useState<News>(NO_NEWS);
  const [running, setRunning] = useState(false);
  const shown = useRef(news);
  const show = useCallback((next: News) => { shown.current = next; setNews(next); }, []);
  const tell = useRef(onNew);
  useEffect(() => { tell.current = onNew; });

  // a new name or description of a script is no reason to run it
  const key = JSON.stringify(scripts.filter((s) => s.watch && canWatch(s.code)).map(({ id, name, code, watch }) => ({ id, name, code, watch, about: "" })));
  const followed = useMemo(() => JSON.parse(key) as OwnScript[], [key]);
  const mine = followed.some((s) => usesPortfolio(s.code));
  const owns = mine ? portfolio : undefined;
  const waiting = mine && !portfolio;

  useEffect(() => {
    if (!ready || waiting || (followed.length === 0 && shown.current === NO_NEWS)) return;
    let active = true;
    const timer = setTimeout(async () => {
      setRunning(true);
      try {
        const found = await findNews(followed, only, owns, () => active);
        if (!found || !active) return;
        const next = keepRead(found, shown.current);
        const fresh = next.items.filter((i) => !i.read && !shown.current.items.some((s) => s.id === i.id)).length;
        show(next);
        await saveUserData("news", next);
        if (fresh > 0) tell.current(fresh);
      } catch {
        // the backend is away; tried again with the next prices
      } finally {
        if (active) setRunning(false);
      }
    }, 500);
    return () => { active = false; clearTimeout(timer); };
  }, [ready, waiting, followed, own, only, owns, refresh, show]);

  const items = useMemo(() => visibleNews(news.items, new Set(instruments.map((i) => i.symbol))), [news, instruments]);
  const markRead = useCallback(() => {
    if (shown.current.items.every((i) => i.read)) return;
    const next = { ...shown.current, items: shown.current.items.map((i) => ({ ...i, read: true })) };
    show(next);
    saveUserData("news", next).catch(() => {}); // then they are new again the next time
  }, [show]);
  return { items, states: news.scripts, running, unread: items.filter((i) => !i.read).length, load: show, markRead };
}
