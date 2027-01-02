import { useCallback, useEffect, useMemo, useState } from "react";
import { Instrument, loadAllFundamentals, loadAnnouncements, loadCloses, MarketAnnouncement, saveUserData } from "@/lib/api";
import { companyItems, goodPrice, isUnread } from "@/lib/companyNews";
import { dayOf } from "@/lib/format";
import { numbersOf } from "@/lib/fundamentals";
import { Language } from "@/lib/language";

/** The backend looks at the websites of the exchanges by itself. This only asks it. */
const LOOK_EVERY_MS = 5 * 60_000;
const MOST_SEEN = 2000;

export type CompanyNewsState = ReturnType<typeof useCompanyNews>;

/** What is new about the companies. Nothing is loaded while the page is in the other focus. */
export function useCompanyNews({ active, instruments, refresh, language, limit }: { active: boolean; instruments: Instrument[]; refresh: number; language: Language; /** P/E of today against its usual one, 0.8 for example */ limit: number }) {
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

  const items = useMemo(() => companyItems(companies, announcements ?? [], closes.of, limit), [companies, announcements, closes, limit]);
  const unread = useMemo(() => {
    const [known, today] = [new Set(seen), dayOf(new Date())];
    return items.filter((i) => isUnread(i, known, today)).map((i) => i.id);
  }, [items, seen]);
  const markRead = useCallback(() => {
    if (unread.length === 0) return;
    const next = [...unread, ...seen].slice(0, MOST_SEEN);
    setSeen(next);
    saveUserData("seenNews", next).catch(() => {}); // then they are new again the next time
  }, [unread, seen]);
  return { /** Null while they are loading */ companies: data ? companies : null, items, unread, failed: failed && !data, loading: !data || !announcements, load: setSeen, markRead };
}
