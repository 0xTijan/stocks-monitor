import { Item } from "@/types/types";
import { loadTradingDays, loadUserData } from "./api";
import { evaluate } from "./evaluator";
import { getMetalUnit } from "./metals";
import { bare, ownIn, OwnScript } from "./own";
import { Position } from "./portfolio";
import { Country, isTest, usesPortfolio } from "./script";

// Saved scripts that run after every price update, and what changed in their results.
// Every day is compared with the day before it. So running a day again gives the same news, and a day that isn't over yet can be corrected.

export interface NewsItem {
  /** Script and day */
  id: string;
  script: string;
  name: string;
  date: string;
  /** What started to match, and what stopped */
  in: string[];
  out: string[];
  read: boolean;
}

/** What a script found the last time */
interface State {
  /** Changes when the script, the country or the unit of gold does. Older results can't be compared then. */
  key: string;
  date: string;
  found: string[];
  /** Results of the day before. Null when they are not known. */
  before: string[] | null;
  error?: string;
}

export interface News { items: NewsItem[]; scripts: Record<string, State> }
export const NO_NEWS: News = { items: [], scripts: {} };

const MOST_ITEMS = 200;
/** After a longer break only the last days are looked at */
const MOST_DAYS = 10;

/** A list that can change, so it can also be a list of companies or a report: not a strategy test, and not only a chart */
export const canWatch = (script: string) => !isTest(script) && /\b(FILTER|SORT)\b/.test(bare(script));

export const symbolOf = ({ item }: Item) => ("Stock" in item ? item.Stock.symbol : "Index" in item ? item.Index.symbol : item.Derived.id);

/** Adds the news of one day, in the place of what was there about it before */
function put(items: NewsItem[], script: OwnScript, date: string, before: string[], found: string[]): NewsItem[] {
  const id = `${script.id}:${date}`;
  const old = items.find((i) => i.id === id);
  const rest = items.filter((i) => i.id !== id);
  const next = { in: found.filter((s) => !before.includes(s)), out: script.watch === "both" ? before.filter((s) => !found.includes(s)) : [] };
  if (next.in.length + next.out.length === 0) return rest;
  const same = old && [...old.in].sort().join() === [...next.in].sort().join() && [...old.out].sort().join() === [...next.out].sort().join();
  return [...rest, { id, script: script.id, name: script.name, date, ...next, read: !!same && old.read }];
}

/** Runs one script for every day since the last time. `days` start with the newest. */
async function follow(script: OwnScript, news: News, days: string[], only: Country | null, portfolio: Position[] | undefined): Promise<News> {
  const mine = usesPortfolio(script.code);
  const run = async (day: string) => [...new Set(((await evaluate(script.code, mine ? portfolio : undefined, undefined, day)).matching_items ?? []).map(symbolOf))];
  const key = JSON.stringify([only, getMetalUnit(), script.code, ...ownIn(script.code).map((x) => x.code)]);
  const known = news.scripts[script.id];
  const last = known?.key === key ? known : undefined;

  const newest = days[0];
  let state: State;
  let items = news.items;
  if (mine) {
    // what was owned on earlier days is not known, so there is only today
    const found = await run(newest);
    const before = !last ? null : last.date === newest ? last.before : last.found;
    state = { key, date: newest, found, before };
    if (before) items = put(items, script, newest, before, found);
  } else {
    // the last day again, because it may not have been over
    const open = last ? days.slice(0, MOST_DAYS).filter((d) => d >= last.date).reverse() : [newest];
    const first = open[0] ?? newest;
    const previous = days[days.indexOf(first) + 1];
    let before = last?.date === first && last.before ? last.before : previous ? await run(previous) : null;
    let found: string[] = [];
    for (const day of open.length > 0 ? open : [newest]) {
      if (day !== first) before = found;
      found = await run(day);
      if (before) items = put(items, script, day, before, found);
    }
    state = { key, date: newest, found, before };
  }
  return { items, scripts: { ...news.scripts, [script.id]: state } };
}

/**
 * Runs all scripts that the user wants to hear about. What is saved is read first, because another open page may have been faster.
 * Returns null if nobody needs the result any more.
 */
export async function findNews(scripts: OwnScript[], only: Country | null, portfolio: Position[] | undefined, active: () => boolean): Promise<News | null> {
  const [{ days }, saved] = await Promise.all([loadTradingDays(), loadUserData()]);
  let news = (saved.news as News | undefined) ?? NO_NEWS;
  // other scripts, and their news, are gone
  news = { items: news.items.filter((i) => scripts.some((s) => s.id === i.script)), scripts: Object.fromEntries(Object.entries(news.scripts).filter(([id]) => scripts.some((s) => s.id === id))) };
  if (days.length === 0) return news;
  for (const script of scripts) {
    if (!active()) return null;
    try {
      news = await follow(script, news, days, only, portfolio);
    } catch (e) {
      // tried again with the next prices
      const old = news.scripts[script.id];
      news = { ...news, scripts: { ...news.scripts, [script.id]: { ...(old ?? { key: "", date: "", found: [], before: null }), error: e instanceof Error ? e.message : String(e) } } };
    }
  }
  if (!active()) return null;
  return { ...news, items: news.items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, MOST_ITEMS) };
}

/** Keeps what was read on the page while the scripts were running */
export const keepRead = (next: News, shown: News): News => ({
  ...next,
  items: next.items.map((i) => (i.read || !shown.items.some((s) => s.read && s.id === i.id && s.in.join() === i.in.join() && s.out.join() === i.out.join()) ? i : { ...i, read: true })),
});

/** News with only what is on the website, in case one country is hidden */
export const visibleNews = (items: NewsItem[], symbols: Set<string>): NewsItem[] =>
  items.flatMap((i) => {
    const shown = (list: string[]) => list.filter((s) => (s.match(/[A-Z\d]*[A-Z][A-Z\d]*/g) ?? []).every((part) => symbols.has(part)));
    const next = { ...i, in: shown(i.in), out: shown(i.out) };
    return next.in.length + next.out.length > 0 ? [next] : [];
  });
