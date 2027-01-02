"use client";

import { ReactNode, useEffect, useState } from "react";
import { CompanyItem, daysBetween, DividendItem, NewsKind, nextDay, ValueItem } from "@/lib/companyNews";
import { changeColor, dayOf, formatDate, formatPercent, formatPrice, formatTwo, withEuro, withPercent } from "@/lib/format";
import { Article, NewsSource, sourceName } from "@/lib/articles";
import { t, Text } from "@/lib/language";
import Logo from "../terminal/Logo";
import type { CompanyNewsState } from "../terminal/useCompanyNews";
import { Button, Dialog, inputClass } from "../terminal/ui";
import type { CompanyTab } from "./CompanyWindow";

type Shown = "all" | NewsKind | "scripts";
const KINDS: [Shown, Text][] = [["all", "All"], ["articles", "In the media"], ["announcements", "Announcements"], ["dividends", "Dividends"], ["reports", "Yearly reports"], ["value", "Good value"], ["scripts", "Your scripts"]];
const TABS: Record<NewsKind, CompanyTab> = { articles: "news", announcements: "news", dividends: "dividends", reports: "results", value: "valuation" };
/** Days at once */
const FIRST = 15;

const change = (v: number | null) => (v === null ? null : <span className={changeColor(v)}>{formatPercent(v)}</span>);
/** "3 days", or a word for the near ones */
const inDays = (n: number) => (n === 0 ? t("today") : n === 1 ? t("tomorrow") : t("in {n} days", { n }));
const link = "break-words text-accent underline";

/** A low P/E alone is no reason to buy, so the profit stands next to it */
function Trend({ item: { last, yearly } }: { item: ValueItem }) {
  const warning: Text | null = (yearly?.value ?? last ?? 0) < 0 || (last ?? 0) < -10 ? "The profit is falling, so the low price can have a good reason."
    : last !== null && last > 50 ? "The profit jumped last year. If that happens only once, the P/E looks too low." : null;
  return (
    <>
      <p className="text-muted">
        {last === null && !yearly ? t("How the profit is changing is not known.") : (
          <>{t("Profit:")} {last !== null && <>{change(last)} {t("last year")}</>}{last !== null && yearly && ", "}{yearly && <>{change(yearly.value)} {t("a year over {n} years", { n: yearly.years })}</>}</>
        )}
      </p>
      {warning && <p className="text-muted">{t(warning)}</p>}
    </>
  );
}

function content(i: CompanyItem, open: () => void, sources: NewsSource[], onOpened: (i: CompanyItem) => void): ReactNode {
  switch (i.kind) {
    case "articles": return (
      <>
        <a className={link} href={i.article.url} target="_blank" rel="noopener noreferrer" onClick={() => onOpened(i)} onAuxClick={(e) => { if (e.button === 1) onOpened(i); }}>{i.article.title}</a>
        <span className="block text-xs text-muted">{sourceName(i.article, sources)}</span>
      </>
    );
    case "announcements": return (
      <>
        <a className={link} href={i.url} target="_blank" rel="noopener noreferrer">{i.title}</a>
        {i.more > 0 && <span className="text-muted"> {t("and {n} older with the same title", { n: i.more })}</span>}
      </>
    );
    case "reports": return (
      <>
        <button type="button" className={`${link} text-left`} onClick={open}>{t("Report of {year}", { year: i.year })}</button>
        <p className="text-muted">
          {[i.revenue !== null && <span key="r">{t("Sales")} {change(i.revenue)}</span>, i.profit !== null && <span key="p">{t("profit")} {change(i.profit)}</span>,
            i.eps !== null && <span key="e">{t("{amount} of profit a share", { amount: withEuro(formatPrice(i.eps)).replace("€−", "−€") })}</span>].filter(Boolean).flatMap((x, n) => (n ? [", ", x] : [x]))}
        </p>
      </>
    );
    case "value": return (
      <>
        <button type="button" className={`${link} text-left`} onClick={open}>{t("P/E is {pe}, usually {usual}", { pe: formatTwo(i.pe), usual: formatTwo(i.usual) })}</button>
        <p className="text-muted">
          {i.byReport === null ? t("The price came down to a good one on this day.") : t("Good since the report of {year}.", { year: i.byReport })} {t("It stays good up to {price}.", { price: withEuro(formatPrice(i.until)) })}
        </p>
        <Trend item={i} />
      </>
    );
    case "dividends": return <Payout item={i} open={open} />;
  }
}

const Payout = ({ item: i, open }: { item: DividendItem; open: () => void }) => (
  <>
    <button type="button" className={`${link} text-left`} onClick={open}>{t("Dividend {amount}", { amount: withEuro(formatPrice(i.amount)) })}</button>
    {i.percent !== null && <span className="text-muted"> {t("{percent} of the price", { percent: formatPercent(i.percent).replace("+", "") })}</span>}
    <p className="text-muted">{t("First day without it: {date}", { date: formatDate(i.date) })}{i.pay ? `, ${t("paid on {date}", { date: formatDate(i.pay) })}` : ""}</p>
  </>
);

/** What is new about the companies: announcements, dividends, yearly reports and good prices. The news from scripts are one tab further. */
export default function CompanyNews({ news, owned, limit, scriptsUnread, scripts, sources, onArticle, onOpen, onSettings, onClose }: {
  news: CompanyNewsState; /** Symbols in the portfolio */ owned: Set<string>; limit: number; scriptsUnread: number; /** The news from scripts */ scripts: ReactNode; /** Of the articles */ sources: NewsSource[]; /** Was opened */ onArticle: (a: Article) => void;
  onOpen: (symbol: string, tab: CompanyTab) => void; onSettings: () => void; onClose: () => void;
}) {
  const [shown, setShown] = useState<Shown>("all");
  const [mine, setMine] = useState(false);
  const [days, setDays] = useState(FIRST);
  // opening the window counts as reading, but what was new stays marked until it closes
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const { unread, markRead } = news;
  useEffect(() => {
    if (unread.length === 0) return;
    setFresh((old) => new Set([...old, ...unread]));
    markRead();
  }, [unread, markRead]);

  const today = dayOf(new Date());
  const part = withPercent(Math.round(limit * 100));
  const all = news.items.filter((i) => !mine || owned.has(i.instrument.symbol));
  const ahead = all.flatMap((i) => { const day = i.kind === "dividends" && nextDay(i, today); return day ? [{ item: i as DividendItem, day }] : []; }).sort((a, b) => a.day.localeCompare(b.day));
  const past = all.filter((i) => (shown === "all" ? i.kind !== "dividends" : i.kind === shown && !ahead.some((a) => a.item === i)));
  const dates = [...new Set(past.map((i) => i.date))];
  const hasAhead = shown === "all" || shown === "dividends";

  const row = (i: CompanyItem, side?: ReactNode) => (
    <li key={i.id} className="flex gap-3 border-t border-line/60 py-2.5 first:border-t-0">
      <button type="button" tabIndex={-1} aria-hidden className="h-fit shrink-0" onClick={() => onOpen(i.instrument.symbol, "overview")}><Logo symbol={i.instrument.symbol} size={32} /></button>
      <div className="min-w-0 flex-1 leading-snug">
        <p className="flex items-center gap-2">
          <button type="button" className="min-w-0 truncate font-semibold hover:underline" onClick={() => onOpen(i.instrument.symbol, "overview")}>{i.instrument.name}</button>
          {owned.has(i.instrument.symbol) && <span className="shrink-0 rounded-full border border-line px-1.5 text-xs text-muted">{t("yours")}</span>}
          {fresh.has(i.id) && <span className="size-2 shrink-0 rounded-full bg-accent"><span className="sr-only">{t("Unread")}</span></span>}
        </p>
        {content(i, () => onOpen(i.instrument.symbol, TABS[i.kind]), sources, (x) => { if (x.kind === "articles" && !x.article.opened) onArticle(x.article); })}
      </div>
      {side}
    </li>
  );
  const empty: Record<NewsKind, string> = {
    articles: t("There are no articles about the companies in your portfolio and in your own lists yet."),
    announcements: t("No announcements are saved yet. After the first start it takes a few minutes until all companies are checked."),
    dividends: t("No dividends in the last year."), reports: t("No yearly reports in the last year."),
    value: t("No company has a P/E of {n} of its usual one or less.", { n: part }),
  };
  return (
    <Dialog title={t("What’s new")} size="max-w-2xl" tall onClose={onClose}>
      <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-3 py-2 [scrollbar-width:none]" role="group" aria-label={t("Kind of news")}>
        {KINDS.map(([kind, name]) => (
          <button key={kind} type="button" aria-pressed={kind === shown} onClick={() => { setShown(kind); setDays(FIRST); }}
            className={`flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm hover:bg-ink/8 ${kind === shown ? "bg-selected font-semibold" : "text-muted"}`}>
            {t(name)}{kind === "scripts" && scriptsUnread > 0 && <span className="text-xs text-accent">{scriptsUnread}</span>}
          </button>
        ))}
      </div>
      <div key={shown} className="min-h-0 flex-1 overflow-y-auto p-4 text-sm max-md:p-3">
        {shown === "scripts" ? scripts : (
          <>
            {owned.size > 0 && <label className="mb-3 flex w-fit items-center gap-2"><input type="checkbox" className="accent-accent" checked={mine} onChange={(e) => setMine(e.target.checked)} />{t("Only companies that I own")}</label>}
            {shown === "articles" && past.length > 0 && <p className="mb-3 text-muted">{t("About the companies in your portfolio and in your own lists.")}</p>}
            {shown === "value" && (
              <p className="mb-3 max-w-prose text-muted">{t("Companies whose P/E is {n} of their usual one or less. The usual one is the middle one of past years. It is a reason to look closer and no advice.", { n: part })}{" "}
                <button type="button" className="text-accent underline" onClick={onSettings}>{t("Change the limit")}</button></p>
            )}
            {news.failed && <p className="text-down">{t("Could not reach the backend. Is the app still running?")}</p>}
            {news.loading && !news.failed && <p className="text-muted">{t("Loading…")}</p>}
            {hasAhead && ahead.length > 0 && (
              <section className="mb-5 rounded-xl border border-line px-3 pt-2.5">
                <h3 className="font-display text-base font-semibold">{t("Dividends ahead")}</h3>
                <ul>{ahead.map(({ item, day }) => row(item, (
                  <p className="shrink-0 text-right leading-snug"><span className="block font-semibold">{inDays(daysBetween(today, day))}</span><span className="text-xs text-muted">{day === item.date ? t("first day without") : t("payment")}</span></p>
                )))}</ul>
              </section>
            )}
            {shown === "dividends" && !news.loading && ahead.length === 0 && <p className="mb-4 text-muted">{t("No announced dividends are ahead. Most companies decide on them between April and August.")}</p>}
            {!news.loading && past.length === 0 && !(hasAhead && ahead.length > 0) && <p className="text-muted">{mine ? t("Nothing about your companies.") : empty[shown === "all" ? "announcements" : shown]}</p>}
            {dates.slice(0, days).map((day) => (
              <section key={day} className="mb-4">
                <h3 className="text-xs font-semibold text-muted">{formatDate(day)}</h3>
                <ul>{past.filter((i) => i.date === day).map((i) => row(i))}</ul>
              </section>
            ))}
            {dates.length > days && <Button className="mb-2 border border-line" onClick={() => setDays(days + FIRST)}>{t("Show older news")}</Button>}
          </>
        )}
      </div>
    </Dialog>
  );
}

/** In the settings. In percent, because that is how the table writes it. */
export function GoodValueSetting({ limit, onLimit }: { limit: number; onLimit: (limit: number) => void }) {
  const [text, setText] = useState(String(Math.round(limit * 100)));
  const value = Number(text);
  const isRight = Number.isInteger(value) && value >= 10 && value <= 150;
  return (
    <div className="mt-3">
      <label className="flex flex-wrap items-center gap-x-2 gap-y-1">{t("A good price has a P/E of at most")}
        <span className="flex items-center gap-1"><input type="number" inputMode="numeric" min={10} max={150} step={5} className={`${inputClass} w-20!`} aria-invalid={!isRight} value={text}
          onChange={(e) => { setText(e.target.value); const v = Number(e.target.value); if (Number.isInteger(v) && v >= 10 && v <= 150) onLimit(v / 100); }} /> %</span>
        {t("of the usual one")}
      </label>
      <p className={`mt-1 text-xs ${isRight ? "text-muted" : "text-down"}`}>{isRight ? t("Lower finds fewer companies. What’s new under the bell lists them.") : t("Enter a whole number from 10 to 150.")}</p>
    </div>
  );
}
