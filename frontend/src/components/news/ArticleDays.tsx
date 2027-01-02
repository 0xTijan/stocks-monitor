"use client";

import { Instrument } from "@/lib/api";
import { Article, dayOfArticle, NewsSource, sourceName, timeOf } from "@/lib/articles";
import { dayOf, formatDate } from "@/lib/format";
import { t } from "@/lib/language";
import Logo from "../terminal/Logo";
import { Icon, IconButton } from "../terminal/ui";

export type ArticleChange = { saved?: boolean; opened?: boolean };

/** Articles and announcements under the days on which they came */
export default function ArticleDays({ items, sources, byIsin, owned, about, isNew = (a) => a.isNew && !a.opened, onOpen, onMark }: {
  items: Article[]; sources: NewsSource[]; byIsin: Map<string, Instrument>; /** Symbols in the portfolio */ owned: Set<string>;
  /** All are about this company, so it isn't written each time */ about?: string; isNew?: (a: Article) => boolean;
  /** A company */ onOpen: (symbol: string) => void; onMark: (a: Article, change: ArticleChange) => void;
}) {
  const today = dayOf(new Date());
  const open = (a: Article) => { if (!a.opened) onMark(a, { opened: true }); };
  const row = (a: Article) => {
    const companies = a.isins.flatMap((i) => (i === about ? [] : byIsin.get(i) ?? []));
    const time = timeOf(a);
    return (
      <li key={a.id} className="flex gap-3 border-t border-line/60 py-3 first:border-t-0">
        {about ? null : companies[0] ? <button type="button" tabIndex={-1} aria-hidden className="h-fit shrink-0" onClick={() => onOpen(companies[0].symbol)}><Logo symbol={companies[0].symbol} size={34} /></button>
          : <span className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-raised text-muted"><Icon name="news" size={17} /></span>}
        <article className="min-w-0 flex-1 leading-snug">
          <p className="flex items-center gap-1.5 text-xs text-muted">
            {isNew(a) && <span className="size-2 shrink-0 rounded-full bg-accent"><span className="sr-only">{t("New")}</span></span>}
            <span className="truncate">{sourceName(a, sources)}{time && ` · ${time}`}</span>
          </p>
          <h3 className="mt-0.5"><a href={a.url} target="_blank" rel="noopener noreferrer" onClick={() => open(a)} onAuxClick={(e) => { if (e.button === 1) open(a); }}
            className={`break-words text-[0.95rem] hover:underline ${a.opened ? "text-muted" : "font-semibold"}`}>{a.title}</a>
            {a.more > 0 && <span className="text-sm text-muted"> {t("and {n} older with the same title", { n: a.more })}</span>}</h3>
          {a.summary && <p className="mt-0.5 line-clamp-2 max-w-prose text-sm text-muted">{a.summary}</p>}
          {companies.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1.5">{companies.map((i) => (
            <button key={i.isin} type="button" onClick={() => onOpen(i.symbol)} className="rounded-full border border-line px-2 py-0.5 text-xs hover:bg-ink/8">{i.name}{owned.has(i.symbol) && <span className="text-muted"> · {t("yours")}</span>}</button>
          ))}</p>}
        </article>
        <IconButton icon="star" filled={a.saved} aria-pressed={undefined} className={`-mr-1.5 -mt-1 ${a.saved ? "text-accent" : "text-muted"}`} label={a.saved ? t("Remove from saved") : t("Save for later")} onClick={() => onMark(a, { saved: !a.saved })} />
      </li>
    );
  };
  return [...new Set(items.map(dayOfArticle))].map((day) => (
    <section key={day} className="mb-4">
      <h2 className="text-xs font-semibold text-muted">{day === today ? t("Today") : formatDate(day)}</h2>
      <ul>{items.filter((a) => dayOfArticle(a) === day).map(row)}</ul>
    </section>
  ));
}
