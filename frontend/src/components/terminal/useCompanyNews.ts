import { useCallback, useEffect, useMemo, useState } from "react";
import { Instrument, loadAllFundamentals, loadAnnouncements, loadCloses, MarketAnnouncement, saveUserData } from "@/lib/api";
import { Article, articleKey, dayOfArticle, EXCHANGE } from "@/lib/articles";
import { companyItems, goodPrice, isFresh, isUnread } from "@/lib/companyNews";
import { dayOf } from "@/lib/format";
import { numbersOf } from "@/lib/fundamentals";
import { Language } from "@/lib/language";

/** The backend looks at the websites of the exchanges by itself. This only asks it. */
const LOOK_EVERY_MS = 5 * 60_000;
const MOST_SEEN = 2000;

export type CompanyNewsState = ReturnType<typeof useCompanyNews>;

/** What is new about the companies. In the other focus nothing is loaded, and only the news about the companies of the user count. */
export function useCompanyNews({ active, instruments, refresh, language, limit, articles, followed }: { active: boolean; instruments: Instrument[]; refresh: number; language: Language; /** P/E of today against its usual one, 0.8 for example */ limit: number; /** About companies that the user owns or follows */ articles: Article[]; /** Their ISINs */ followed: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof loadAllFundamentals>> | null>(null);
  const [announcements, setAnnouncements] = useState<MarketAnnouncement[] | null>(null);
  const [closes, setCloses] = useState<{ refresh: number; of: Record<string, [string, number][]> }>({ refresh: 0, of: {} });
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);

  useEffect(() => {
    if (!active) return;
    let current = true;
    loadAllFundamentals().then((d) => { if (current) { setData(d); setFailed(false); } }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [active, refresh]);
  useEffect(() => {
    if (!active) return;
    let current = true;
    const look = () => { if (!document.hidden) loadAnnouncements(language).then((a) => { if (current) setAnnouncements(a); }, () => {}); };
    look();
    const timer = setInterval(look, LOOK_EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { current = false; clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [active, refresh, language]);

  const companies = useMemo(() => (!data ? [] : instruments.flatMap((instrument) => {
    const own = instrument.kind === "stock" && data[instrument.isin];
    return own ? [{ instrument, numbers: numbersOf(instrument, own), dividends: own.reported.dividends }] : [];
  })), [data, instruments]);

  // the day on which a price became good needs all prices, but only of the few companies that are cheap now
  const cheap = useMemo(() => companies.filter((c) => goodPrice(c.numbers, c.instrument.price, limit)).map((c) => c.instrument.symbol).sort().join(" "), [companies, limit]);
  useEffect(() => {
    if (!active || !cheap) return;
    let current = true;
    Promise.all(cheap.split(" ").map(async (s) => [s, await loadCloses(s).catch(() => [])] as const)).then((all) => { if (current) setCloses({ refresh, of: Object.fromEntries(all) }); });
    return () => { current = false; };
  }, [active, cheap, refresh]);

  const inMedia = useMemo(() => {
    const mine = new Map(instruments.filter((i) => followed.includes(i.isin)).map((i) => [i.isin, i]));
    return articles.filter((a) => a.source !== EXCHANGE).flatMap((article) => { const isin = article.isins.find((i) => mine.has(i)); return isin ? [{ article, instrument: mine.get(isin)! }] : []; });
  }, [articles, followed, instruments]);
  const items = useMemo(() => companyItems(companies, announcements ?? [], closes.of, limit, inMedia), [companies, announcements, closes, limit, inMedia]);
  const unread = useMemo(() => {
    const [known, today] = [new Set(seen), dayOf(new Date())];
    if (!active) return articles.filter((a) => !known.has(articleKey(a)) && !a.opened && a.more === 0 && isFresh(dayOfArticle(a), today)).map(articleKey);
    return items.filter((i) => isUnread(i, known, today)).map((i) => i.id);
  }, [active, articles, items, seen]);
  const markRead = useCallback(() => {
    if (unread.length === 0) return;
    const next = [...unread, ...seen].slice(0, MOST_SEEN);
    setSeen(next);
    saveUserData("seenNews", next).catch(() => {}); // then they are new again the next time
  }, [unread, seen]);
  return { /** Null while they are loading */ companies: data ? companies : null, items, unread, failed: failed && !data, loading: !data || !announcements, load: setSeen, markRead };
}
