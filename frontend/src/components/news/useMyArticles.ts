import { useCallback, useEffect, useRef, useState } from "react";
import { loadNews, markNews } from "@/lib/api";
import { Article } from "@/lib/articles";
import { Language } from "@/lib/language";
import type { ArticleChange } from "./ArticleDays";

const LOOK_EVERY_MS = 5 * 60_000;
const MOST = "100";
const NONE: Article[] = [];

/** The newest news about the companies that the user owns or follows */
export function useMyArticles({ ready, isins, language, onNew }: { ready: boolean; /** With commas. Empty without any. */ isins: string; language: Language; /** Came while the page is open */ onNew: () => void }) {
  const [found, setFound] = useState<{ key: string; items: Article[] } | null>(null);
  const tell = useRef(onNew);
  useEffect(() => { tell.current = onNew; });
  const key = `${language} ${isins}`;
  useEffect(() => {
    if (!ready || !isins) return;
    let active = true;
    let known: Set<string> | null = null;
    const look = async () => {
      if (document.hidden) return;
      const answer = await loadNews({ language, topic: "companies", isins, limit: MOST }).catch(() => null);
      if (!active || !answer) return;
      if (known && answer.items.some((a) => !known!.has(a.id) && a.more === 0)) tell.current();
      known = new Set(answer.items.map((a) => a.id));
      setFound({ key, items: answer.items });
    };
    look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { active = false; clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [ready, isins, language, key]);
  const mark = useCallback((a: Article, change: ArticleChange) => {
    const put = (c: ArticleChange) => setFound((old) => old && { ...old, items: old.items.map((x) => (x.id === a.id ? { ...x, ...c } : x)) });
    put(change);
    return markNews(a.id, change).catch((e) => { put({ saved: a.saved, opened: a.opened }); throw e; });
  }, []);
  return { items: isins && found?.key === key ? found.items : NONE, loading: !!isins && found?.key !== key, mark };
}
