"use client";

import { useEffect, useMemo, useState } from "react";
import { Instrument } from "@/lib/api";
import { Article, articleKey, NewsSource } from "@/lib/articles";
import { t } from "@/lib/language";
import { Button } from "../terminal/ui";
import ArticleDays, { ArticleChange } from "./ArticleDays";

export interface MyArticlesProps {
  items: Article[]; loading: boolean; /** Nothing is owned or followed */ isEmpty: boolean; /** Keys of what was not seen yet */ unread: string[]; onRead: () => void;
  sources: NewsSource[]; instruments: Instrument[]; owned: Set<string>; onOpen: (symbol: string) => void; onMark: (a: Article, change: ArticleChange) => void; /** The page with everything */ onAll: () => void;
}

/** News about the companies that the user owns or follows, under the bell */
export default function MyArticles({ items, loading, isEmpty, unread, onRead, sources, instruments, owned, onOpen, onMark, onAll }: MyArticlesProps) {
  const byIsin = useMemo(() => new Map(instruments.map((i) => [i.isin, i])), [instruments]);
  // opening the window counts as reading, but what was new stays marked until it closes
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (unread.length === 0) return;
    setFresh((old) => new Set([...old, ...unread]));
    onRead();
  }, [unread, onRead]);
  return (
    <>
      <p className="mb-3 text-muted">{isEmpty ? t("Add companies to your portfolio or to a list of your own. News about them then appear here.") : t("About the companies in your portfolio and in your own lists.")}</p>
      {loading && <p className="mb-3 text-muted">{t("Loading…")}</p>}
      {!isEmpty && !loading && items.length === 0 && <p className="mb-3">{t("There is no news about them yet.")}</p>}
      <ArticleDays items={items} sources={sources} byIsin={byIsin} owned={owned} isNew={(a) => fresh.has(articleKey(a))} onOpen={onOpen} onMark={onMark} />
      <Button className="border border-line" onClick={onAll}>{t("All news")}</Button>
    </>
  );
}
