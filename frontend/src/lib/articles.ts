// The news: articles of the media and official announcements, as the News page shows them
import { dayOf } from "./format";
import { t, tData } from "./language";

export interface Article {
  id: string; source: string; published: string;
  /** The source gives no time */ dayOnly: boolean;
  title: string; summary: string | null; url: string;
  /** Older announcements with the same title */ more: number;
  isins: string[];
  /** Came after the last visit */ isNew: boolean;
  saved: boolean; opened: boolean;
}
export type NewsTitle = Pick<Article, "published" | "dayOnly" | "title">;
/** From the first to the last day */
export interface NewsDays { from: string; until: string }
export interface NewsSource { id: string; name: string; language: string; readAt: string | null; error: string | null }
export interface NewsOverview { /** New and not opened */ new: number; /** When the last one came */ newest: string | null; /** In the news this week */ top: { isin: string; count: number }[]; sources: NewsSource[] }
/** What came after `since` is new. It stays new until the visit is over. */
export interface NewsVisit { since: string; last: string }

export type NewsTopic = "companies" | "economy" | "saved";
export type NewsTime = "any" | "today" | "week" | "month" | "days";
export const EXCHANGE = "exchange";

const PAUSE_MS = 30 * 60_000;
/** Coming back within half an hour is still the same visit */
export const nextVisit = (visit: NewsVisit, now: Date): NewsVisit =>
  ({ since: now.getTime() - Date.parse(visit.last) > PAUSE_MS ? visit.last : visit.since, last: now.toISOString() });

/** Official announcements have a day only, which is the same everywhere */
export const dayOfArticle = (a: Pick<Article, "published" | "dayOnly">) => (a.dayOnly ? a.published.slice(0, 10) : dayOf(new Date(a.published)));
export const timeOf = (a: Article) => {
  const d = new Date(a.published);
  return a.dayOnly ? null : `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/** Midnight where the user is, some days from a day */
const midnight = (day: string, plus = 0) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d + plus).toISOString();
};
/** The moments of a choice; the days are only used with "days" */
export function timeSpan(time: NewsTime, from: string, until: string): { from?: string; until?: string } {
  const today = dayOf(new Date());
  if (time === "days") return { ...(from && { from: midnight(from) }), ...(until && { until: midnight(until, 1) }) };
  return time === "any" ? {} : { from: midnight(today, { today: 0, week: -6, month: -29 }[time]) };
}

/** In the list of what was already seen. An announcement is the same one in both languages. */
export const articleKey = (a: Article) => (a.source === EXCHANGE ? a.id.replace(/^e(.{12})(?:sl|en)(\d+)$/, "a:$1:$2") : `n:${a.id}`);

export const sourceName = (a: Article, sources: NewsSource[]) =>
  a.source !== EXCHANGE ? tData(sources.find((s) => s.id === a.source)?.name ?? a.source)
    : a.isins[0]?.startsWith("HR") ? t("Announcement in Zagreb") : t("Announcement in Ljubljana");
