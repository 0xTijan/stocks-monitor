"use client";

import { useMemo } from "react";
import { Instrument } from "@/lib/api";
import { NewsDays, NewsSource, timeSpan } from "@/lib/articles";
import { formatDate } from "@/lib/format";
import { getLanguage, t } from "@/lib/language";
import { Button, Icon } from "../terminal/ui";
import ArticleDays from "./ArticleDays";
import { useArticleList } from "./useArticleList";

export interface CompanyArticlesTools { sources: NewsSource[]; /** What came later is new */ since: string | undefined; /** Symbols in the portfolio */ owned: Set<string>; onOpened: () => void; onNotice: (text: string) => void }

/** Everything that was written about one company, and what it announced */
export default function CompanyArticles({ instrument, instruments, days, onDays, onOpen, ...tools }: CompanyArticlesTools & {
  instrument: Instrument; instruments: Instrument[]; /** Only these, from a mark on the chart */ days: NewsDays | null; onDays: (days: null) => void; onOpen: (symbol: string) => void;
}) {
  const byIsin = useMemo(() => new Map(instruments.map((i) => [i.isin, i])), [instruments]);
  const { list, busy, failed, more, mark } = useArticleList({
    query: { language: getLanguage(), isins: instrument.isin, since: tools.since, ...(days && timeSpan("days", days.from, days.until)) }, onOpened: tools.onOpened, onNotice: tools.onNotice,
  });
  return (
    <div aria-busy={busy} className="max-w-3xl">
      {days && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <p className="font-semibold">{days.from === days.until ? formatDate(days.from) : `${formatDate(days.from)} – ${formatDate(days.until)}`}</p>
          <Button className="border border-line" onClick={() => onDays(null)}><Icon name="close" size={14} />{t("Show all news")}</Button>
        </div>
      )}
      {failed && <p role="alert" className="text-down">{t("Could not reach the backend. Is the app still running?")}</p>}
      {!list && !failed && <p className="text-muted">{t("Loading…")}</p>}
      {list && !failed && !busy && list.items.length === 0 && <p className="max-w-prose text-muted">{t("There is no news about {name} yet. The app only finds what was published since you started to use it.", { name: instrument.name })}</p>}
      <ArticleDays items={list?.items ?? []} sources={tools.sources} byIsin={byIsin} owned={tools.owned} about={instrument.isin} onOpen={onOpen} onMark={mark} />
      {list?.next && <Button disabled={busy} className="border border-line" onClick={more}>{t("Show older news")}</Button>}
    </div>
  );
}
