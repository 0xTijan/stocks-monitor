"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { checkNews, Instrument, loadNews, markNews } from "@/lib/api";
import { Article, dayOfArticle, EXCHANGE, NewsOverview, NewsTime, NewsTopic, sourceName, timeOf, timeSpan } from "@/lib/articles";
import { dayOf, formatDate } from "@/lib/format";
import { getLanguage, t, tData, Text } from "@/lib/language";
import { Section } from "../portfolio/Insights";
import Brand from "../terminal/Brand";
import Logo from "../terminal/Logo";
import { Button, Icon, IconButton, inputClass } from "../terminal/ui";

const TOPICS: [NewsTopic, Text][] = [["companies", "Companies"], ["economy", "Economy"], ["saved", "Saved"]];
const TIMES: [NewsTime, Text][] = [["any", "Any time"], ["today", "Today"], ["week", "Last 7 days"], ["month", "Last 30 days"], ["days", "Choose days"]];
const TYPING_MS = 300;
const MINE = "mine";

/** When a source was read: the time, and the day too when it was not today */
const readAt = (iso: string) => {
  const d = new Date(iso);
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return dayOf(d) === dayOf(new Date()) ? time : `${formatDate(dayOf(d))}, ${time}`;
};

export default function NewsPage({ instruments, owned, lists, since, overview, onOverview, isBusiness, actions, onOpen, onCharts, onNotice }: {
  instruments: Instrument[]; /** Symbols in the portfolio */ owned: Set<string>; /** Lists of the user */ lists: { id: string; name: string; symbols: string[] }[];
  /** What came later is new */ since: string | undefined; overview: NewsOverview | null; onOverview: () => Promise<void>; isBusiness: boolean; actions: ReactNode;
  onOpen: (symbol: string) => void; onCharts: () => void; onNotice: (text: string) => void;
}) {
  const [topic, setTopic] = useState<NewsTopic>("companies");
  /** Empty for all, MINE, the id of a list, or an ISIN */
  const [who, setWho] = useState("");
  const [source, setSource] = useState("");
  const [time, setTime] = useState<NewsTime>("any");
  const [days, setDays] = useState({ from: "", until: "" });
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [onlyNew, setOnlyNew] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSearch(typed.trim()), TYPING_MS); return () => clearTimeout(timer); }, [typed]);

  const byIsin = useMemo(() => new Map(instruments.map((i) => [i.isin, i])), [instruments]);
  const companies = useMemo(() => instruments.filter((i) => i.kind === "stock").sort((a, b) => a.name.localeCompare(b.name)), [instruments]);
  // as text, so that a new price doesn't load the list again
  const isins = who === "" || topic === "economy" ? null : companies.filter((c) => (who === MINE ? owned.has(c.symbol) : lists.find((l) => l.id === who)?.symbols.includes(c.symbol) ?? c.isin === who)).map((c) => c.isin).join();

  const [list, setList] = useState<{ items: Article[]; next: string | null; /** The newest one at that time */ newest: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [checking, setChecking] = useState(false);
  const [nonce, setNonce] = useState(0);
  const asked = useRef(0);
  const newest = overview?.newest ?? null;
  // the overview can come before or after the list
  const latest = useRef(newest);
  useEffect(() => {
    latest.current = newest;
    if (newest) setList((old) => (old && !old.newest ? { ...old, newest } : old));
  }, [newest]);
  const load = async (after?: string) => {
    const id = ++asked.current;
    setBusy(true);
    try {
      const found = isins === "" ? { items: [], next: null } : await loadNews({
        language: getLanguage(), topic: topic === "saved" ? undefined : topic, saved: topic === "saved", isins: isins ?? undefined, sources: source || undefined, search: search || undefined,
        ...timeSpan(time, days.from, days.until), since, onlyNew, after,
      });
      if (id !== asked.current) return;
      setList((old) => (after && old ? { ...old, items: [...old.items, ...found.items], next: found.next } : { ...found, newest: latest.current }));
      setFailed(false);
    } catch {
      if (id === asked.current) setFailed(true);
    } finally {
      if (id === asked.current) setBusy(false);
    }
  };
  const isReady = since !== undefined;
  useEffect(() => {
    if (isReady) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady, since, topic, isins, source, time, days, search, onlyNew, nonce]);
  const reload = () => { setNonce((n) => n + 1); };
  const hasArrived = !!list?.newest && !!newest && newest > list.newest;

  const check = async () => {
    setChecking(true);
    try {
      await checkNews();
      await onOverview();
      reload();
    } catch {
      onNotice(t("Could not reach the backend. Is the app still running?"));
    } finally {
      setChecking(false);
    }
  };
  const mark = (a: Article, change: { saved?: boolean; opened?: boolean }) => {
    const put = (c: Partial<Article>) => setList((old) => old && { ...old, items: old.items.map((x) => (x.id === a.id ? { ...x, ...c } : x)) });
    put(change);
    markNews(a.id, change).then(() => { if (change.opened) onOverview(); }, () => { put({ saved: a.saved, opened: a.opened }); onNotice(t("Your last change could not be saved. Is the backend running?")); });
  };
  const open = (a: Article) => { if (!a.opened) mark(a, { opened: true }); };

  const isFiltered = who !== "" && topic !== "economy" || source !== "" || time !== "any" || search !== "" || onlyNew;
  const clear = () => { setWho(""); setSource(""); setTime("any"); setDays({ from: "", until: "" }); setTyped(""); setSearch(""); setOnlyNew(false); };
  const today = dayOf(new Date());
  const dates = [...new Set(list?.items.map(dayOfArticle))];
  const sources = overview?.sources ?? [];

  const row = (a: Article) => {
    const about = a.isins.flatMap((i) => byIsin.get(i) ?? []);
    const time = timeOf(a);
    return (
      <li key={a.id} className="flex gap-3 border-t border-line/60 py-3 first:border-t-0">
        {about[0] ? <button type="button" tabIndex={-1} aria-hidden className="h-fit shrink-0" onClick={() => onOpen(about[0].symbol)}><Logo symbol={about[0].symbol} size={34} /></button>
          : <span className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-raised text-muted"><Icon name="news" size={17} /></span>}
        <article className="min-w-0 flex-1 leading-snug">
          <p className="flex items-center gap-1.5 text-xs text-muted">
            {a.isNew && !a.opened && <span className="size-2 shrink-0 rounded-full bg-accent"><span className="sr-only">{t("New")}</span></span>}
            <span className="truncate">{sourceName(a, sources)}{time && ` · ${time}`}</span>
          </p>
          <h3 className="mt-0.5"><a href={a.url} target="_blank" rel="noopener noreferrer" onClick={() => open(a)} onAuxClick={(e) => { if (e.button === 1) open(a); }}
            className={`break-words text-[0.95rem] hover:underline ${a.opened ? "text-muted" : "font-semibold"}`}>{a.title}</a>
            {a.more > 0 && <span className="text-sm text-muted"> {t("and {n} older with the same title", { n: a.more })}</span>}</h3>
          {a.summary && <p className="mt-0.5 line-clamp-2 max-w-prose text-sm text-muted">{a.summary}</p>}
          {about.length > 0 && <p className="mt-1.5 flex flex-wrap gap-1.5">{about.map((i) => (
            <button key={i.isin} type="button" onClick={() => onOpen(i.symbol)} className="rounded-full border border-line px-2 py-0.5 text-xs hover:bg-ink/8">{i.name}{owned.has(i.symbol) && <span className="text-muted"> · {t("yours")}</span>}</button>
          ))}</p>}
        </article>
        <IconButton icon="star" filled={a.saved} aria-pressed={undefined} className={`-mr-1.5 -mt-1 ${a.saved ? "text-accent" : "text-muted"}`} label={a.saved ? t("Remove from saved") : t("Save for later")} onClick={() => mark(a, { saved: !a.saved })} />
      </li>
    );
  };

  const top = overview?.top.flatMap(({ isin, count }) => { const i = byIsin.get(isin); return i ? [{ i, count }] : []; }) ?? [];
  const select = `${inputClass} w-auto! min-w-0 max-md:flex-1 max-md:basis-[45%]`;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="bar flex h-12 shrink-0 items-center gap-1 px-3 max-md:h-11 max-md:px-2">
        <Brand className="mr-4 max-w-56 shrink-0 max-md:hidden" />
        <h1 className="font-display text-lg font-semibold">{t("News")}</h1>
        <div className="flex-1" />
        <Button className="max-md:hidden" onClick={onCharts}><Icon name={isBusiness ? "ledger" : "chart"} />{isBusiness ? t("Companies") : t("Charts")}</Button>
        {actions}
      </header>
      <div className="cells-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4 max-md:px-1.5 max-md:pb-2">
        <div className="cells mx-auto grid max-w-[80rem] items-start gap-3 max-md:gap-2 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-label={t("News")} aria-busy={busy} className="surface min-w-0 rounded-2xl bg-panel p-3 md:p-5">
            <div className="head mb-3 flex flex-wrap items-center gap-1">
              <div role="group" aria-label={t("Kind of news")} className="flex">
                {TOPICS.map(([id, name]) => <Button key={id} active={id === topic} onClick={() => setTopic(id)}>{id === "saved" && <Icon name="star" size={16} />}{t(name)}</Button>)}
              </div>
              <div className="flex-1" />
              <Button disabled={checking} title={t("Look for news")} aria-label={t("Look for news")} onClick={check}><span className={checking ? "animate-spin" : ""}><Icon name="refresh" size={16} /></span><span className="max-sm:hidden">{checking ? t("Looking…") : t("Look for news")}</span></Button>
            </div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t("Search the news")} placeholder={t("Search the news")} className={`${inputClass} md:w-52!`} />
              {topic !== "economy" && <select value={who} onChange={(e) => setWho(e.target.value)} aria-label={t("About")} className={`${select} md:max-w-48`}>
                <option value="">{t("All companies")}</option>
                {owned.size > 0 && <option value={MINE}>{t("My holdings")}</option>}
                {lists.length > 0 && <optgroup label={t("My lists")}>{lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</optgroup>}
                <optgroup label={t("Companies")}>{companies.map((c) => <option key={c.isin} value={c.isin}>{c.name}</option>)}</optgroup>
              </select>}
              <select value={source} onChange={(e) => setSource(e.target.value)} aria-label={t("Source")} className={`${select} md:max-w-48`}>
                <option value="">{t("All sources")}</option>
                {topic !== "economy" && <option value={EXCHANGE}>{t("Official announcements")}</option>}
                {sources.map((s) => <option key={s.id} value={s.id}>{tData(s.name)}</option>)}
              </select>
              <select value={time} onChange={(e) => setTime(e.target.value as NewsTime)} aria-label={t("Period")} className={select}>
                {TIMES.map(([id, name]) => <option key={id} value={id}>{t(name)}</option>)}
              </select>
              {time === "days" && <span className="flex items-center gap-1.5 text-sm max-md:w-full">
                <input type="date" max={days.until || today} value={days.from} aria-label={t("First day")} onChange={(e) => setDays((d) => ({ ...d, from: e.target.value }))} className={inputClass} />–
                <input type="date" min={days.from} max={today} value={days.until} aria-label={t("Last day")} onChange={(e) => setDays((d) => ({ ...d, until: e.target.value }))} className={inputClass} /></span>}
              <label className="flex min-h-9 items-center gap-1.5 text-sm max-md:flex-1 max-md:basis-[45%]"><input type="checkbox" className="accent-accent" checked={onlyNew} onChange={(e) => setOnlyNew(e.target.checked)} />{t("Only new")}</label>
              {isFiltered && <Button onClick={clear}><Icon name="close" size={14} />{t("Clear")}</Button>}
            </div>

            {hasArrived && <Button className="mb-3 w-full border border-accent text-accent" onClick={reload}>{t("New articles have come. Show them")}</Button>}
            {failed && <p role="alert" className="py-6 text-center text-sm text-down">{t("Could not reach the backend. Is the app still running?")}</p>}
            {!list && !failed && <p className="py-10 text-center text-sm text-muted">{t("Loading…")}</p>}
            {list && !failed && list.items.length === 0 && !busy && (
              <p className="mx-auto max-w-prose py-10 text-center text-sm text-muted">
                {isins === "" ? t("There are no companies on this list.") : isFiltered ? t("Nothing was found. Try another word, or clear the filters.") : topic === "saved" ? t("Nothing is saved yet. Press the star next to an article to keep it here.")
                  : t("There is no news yet. The app looks for it at the start and every hour.")}
              </p>
            )}
            {dates.map((day) => (
              <section key={day} className="mb-4">
                <h2 className="text-xs font-semibold text-muted">{day === today ? t("Today") : formatDate(day)}</h2>
                <ul>{list!.items.filter((a) => dayOfArticle(a) === day).map(row)}</ul>
              </section>
            ))}
            {list?.next && <Button disabled={busy} className="border border-line" onClick={() => load(list.next!)}>{t("Show older news")}</Button>}
          </section>

          <aside className="cells flex min-w-0 flex-col gap-3 max-md:gap-2">
            {top.length > 0 && <Section title={t("In the news this week")}>
              <ul className="text-sm">{top.map(({ i, count }) => (
                <li key={i.isin}><button type="button" aria-pressed={who === i.isin} title={t("Only news about {name}", { name: i.name })} onClick={() => { setTopic("companies"); setWho(who === i.isin ? "" : i.isin); }}
                  className={`row flex w-full items-center gap-2.5 rounded-lg px-1.5 py-1.5 text-left hover:bg-ink/8 ${who === i.isin ? "bg-selected font-semibold" : ""}`}>
                  <Logo symbol={i.symbol} size={24} /><span className="min-w-0 flex-1 truncate">{i.name}</span><span className="tabular-nums text-muted">{count}</span>
                </button></li>
              ))}</ul>
            </Section>}
            {sources.length > 0 && <Section title={t("Sources")}>
              <ul className="space-y-1.5 text-sm">{sources.map((s) => (
                <li key={s.id} className="flex items-baseline justify-between gap-3"><span className="min-w-0 truncate">{tData(s.name)}</span>
                  <span title={s.error ?? undefined} className={`shrink-0 text-xs ${s.error ? "text-down" : "text-muted"}`}>{s.error ? t("could not be read") : s.readAt ? readAt(s.readAt) : "–"}</span></li>
              ))}</ul>
              <p className="mt-3 text-xs text-muted">{t("When each one was last read. Articles open on the website of the source, and some need a subscription there.")}</p>
            </Section>}
          </aside>
        </div>
      </div>
    </div>
  );
}
