// What is new about the companies, for the fundamentals focus. All of it is worked out from saved data, so nothing is missed while the app is closed.
import { Article, articleKey, dayOfArticle } from "./articles";
import type { Instrument, MarketAnnouncement } from "./api";
import { dayOf } from "./format";
import { Numbers, usual, valueOf, yearlyGrowth } from "./fundamentals";

export type NewsKind = "articles" | "announcements" | "dividends" | "reports" | "value";
interface Base { /** Stays the same, to remember what was read */ id: string; instrument: Instrument; date: string }
export interface AnnouncementItem extends Base { kind: "announcements"; title: string; url: string; /** Older ones with the same title */ more: number }
/** In the media, about a company that the user owns or follows */
export interface ArticleItem extends Base { kind: "articles"; article: Article }
/** Its date is the day from which a buyer no longer gets it */
export interface DividendItem extends Base { kind: "dividends"; amount: number; pay: string | null; /** In percent of today's price */ percent: number | null; url: string | null }
export interface ReportItem extends Base { kind: "reports"; year: number; revenue: number | null; profit: number | null; eps: number | null; url: string | null }
export interface ValueItem extends Base {
  kind: "value"; pe: number; usual: number; years: number; /** Up to this price it counts as good */ until: number;
  /** When the newest report made it cheap, and not the price */ byReport: number | null;
  /** Of the profit in percent: last year, and a year over some years */ last: number | null; yearly: { value: number; years: number } | null;
}
export type CompanyItem = ArticleItem | AnnouncementItem | DividendItem | ReportItem | ValueItem;

const DAY = 86_400_000;
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const KEPT_DAYS = 400;
/** What is older doesn't count as unread */
const FRESH_DAYS = 14;
export const isFresh = (day: string, today: string) => daysBetween(day, today) <= FRESH_DAYS;

/** Highest price at which P/E is still low enough, or null when today's is too high or a number is missing */
export function goodPrice({ now, all }: Numbers, price: number | null, limit: number): { pe: number; usual: number; years: number; until: number } | null {
  const [pe, past] = [valueOf("pe", now), usual(all, (m) => valueOf("pe", m))];
  if (!price || pe === null || pe <= 0 || !past || pe > limit * past.value) return null;
  return { pe, usual: past.value, years: past.years, until: (price * limit * past.value) / pe };
}

/** A price that only goes a little over the limit and comes back is not news again */
const ROOM = 1.05;
/** The day on which the price came down to `until`, but not before `first`, when the profit was not known yet */
export function reachedOn(closes: [day: string, close: number][], until: number, first: string): { day: string; byReport: boolean } | null {
  let reached: string | null = null;
  for (let i = closes.length - 1; i >= 0; i--) {
    const [day, close] = closes[i];
    if (close > until * ROOM) break;
    if (close <= until) reached = day;
    if (day <= first) return { day: first, byReport: true };
  }
  return reached === null ? null : { day: reached, byReport: false };
}

export const newestReport = ({ years }: Numbers) => years.find((y) => y.published && y.main.owners_profit !== undefined) ?? years.find((y) => y.published);

export function companyItems(companies: { instrument: Instrument; numbers: Numbers; dividends: { id: number; ex: string; pay: string | null; now: number; source: string | null }[] }[],
  announcements: MarketAnnouncement[], closes: Record<string, [string, number][]>, limit: number, articles: { article: Article; instrument: Instrument }[]): CompanyItem[] {
  const today = dayOf(new Date());
  const byIsin = new Map(companies.map((c) => [c.instrument.isin, c.instrument]));
  const isRecent = (day: string) => daysBetween(day, today) <= KEPT_DAYS;
  const items: CompanyItem[] = announcements.flatMap((a) => {
    const instrument = byIsin.get(a.isin);
    return instrument ? [{ kind: "announcements" as const, id: `a:${a.isin}:${a.id}`, instrument, date: a.published, title: a.title, url: a.url, more: a.more }] : [];
  });
  for (const { article, instrument } of articles) items.push({ kind: "articles", id: articleKey(article), instrument, date: dayOfArticle(article), article });
  for (const { instrument, numbers, dividends } of companies) {
    const { isin, price } = instrument;
    for (const d of dividends.filter((d) => isRecent(d.ex))) {
      items.push({ kind: "dividends", id: `d:${isin}:${d.ex}:${d.now}`, instrument, date: d.ex, pay: d.pay, amount: d.now, percent: price ? (d.now / price) * 100 : null, url: d.source });
    }
    const report = newestReport(numbers);
    const moment = report && numbers.all.find((m) => m.year === report.year);
    if (report?.published && moment && isRecent(report.published)) {
      items.push({ kind: "reports", id: `r:${isin}:${report.year}`, instrument, date: report.published, year: report.year, url: report.source, eps: moment.eps,
        revenue: valueOf("revenue_growth", moment), profit: valueOf("profit_growth", moment) });
    }
    const good = goodPrice(numbers, price, limit);
    const reached = good && closes[instrument.symbol] && reachedOn(closes[instrument.symbol], good.until, report?.published ?? "");
    if (good && reached) {
      items.push({ kind: "value", id: `v:${isin}:${reached.day}`, instrument, date: reached.day, ...good, byReport: reached.byReport ? report!.year : null,
        last: numbers.all[0] ? valueOf("profit_growth", numbers.all[0]) : null, yearly: yearlyGrowth(numbers.all, (m) => m.main.owners_profit ?? null) });
    }
  }
  return items.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id, "en", { numeric: true }));
}

/** The next day of a dividend that is still to come: the first without it, or the one of the payment */
export const nextDay = (d: DividendItem, today: string) => (d.date >= today ? d.date : d.pay && d.pay >= today ? d.pay : null);

/** Weekly notices of a company that buys its own shares don't ring the bell */
export const isUnread = (i: CompanyItem, seen: Set<string>, today: string) =>
  !seen.has(i.id) && (i.kind === "dividends" ? nextDay(i, today) !== null : isFresh(i.date, today) && !(i.kind === "announcements" && i.more > 0) && !(i.kind === "articles" && i.article.opened));
