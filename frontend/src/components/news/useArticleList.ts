import { useEffect, useRef, useState } from "react";
import { loadNews, markNews, NewsQuery } from "@/lib/api";
import { Article } from "@/lib/articles";
import { t } from "@/lib/language";
import type { ArticleChange } from "./ArticleDays";

/** One list of news that is loaded again when the question changes, and grows with older ones */
export function useArticleList({ query, onLoaded, onOpened, onNotice }: {
  /** "wait" until everything is known, "nothing" when there can't be any */ query: NewsQuery | "wait" | "nothing";
  onLoaded?: () => void; /** An article was marked as opened */ onOpened: () => void; onNotice: (text: string) => void;
}) {
  const [list, setList] = useState<{ items: Article[]; next: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const asked = useRef(0);
  const load = async (after?: string) => {
    if (query === "wait") return;
    const id = ++asked.current;
    setBusy(true);
    try {
      const found = query === "nothing" ? { items: [], next: null } : await loadNews({ ...query, after });
      if (id !== asked.current) return;
      setList((old) => (after && old ? { items: [...old.items, ...found.items], next: found.next } : found));
      if (!after) onLoaded?.();
      setFailed(false);
    } catch {
      if (id === asked.current) setFailed(true);
    } finally {
      if (id === asked.current) setBusy(false);
    }
  };
  // as text, so that an equal question isn't asked again
  const key = JSON.stringify(query);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, nonce]);

  const mark = (a: Article, change: ArticleChange) => {
    const put = (c: Partial<Article>) => setList((old) => old && { ...old, items: old.items.map((x) => (x.id === a.id ? { ...x, ...c } : x)) });
    put(change);
    markNews(a.id, change).then(() => { if (change.opened) onOpened(); }, () => { put({ saved: a.saved, opened: a.opened }); onNotice(t("Your last change could not be saved. Is the backend running?")); });
  };
  return { list, busy, failed, mark, reload: () => setNonce((n) => n + 1), more: () => { if (list?.next) load(list.next); } };
}
