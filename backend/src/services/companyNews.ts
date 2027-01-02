// Links to what a company published: its announcements and its reports. Nothing is saved, only remembered for a while.
import { VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { readZagreb, searchSeonet, SEONET, ZAGREB, zagrebPage } from '../helpers/exchangePages';

const REMEMBER_MS = 3 * 60 * 60 * 1000;
const MOST = 30;
type Language = 'en' | 'sl';
export interface Link { title: string; published: string; url: string; /** How many more with the same title follow right after it */ more?: number }
/** Reports of Zagreb have a period instead of a title: the quarter, or 0 for the whole year */
export interface ReportLink extends Omit<Link, 'title'> { title: string | null; year?: number; quarter?: number }
export interface CompanyNews { /** The page with everything */ page: string; announcements: Link[]; reports: ReportLink[] }

/** Companies that buy their own shares announce it every week, which would hide everything else: of the same title only the newest stays */
const gather = (all: Link[]) => {
    const result = new Map<string, Link>();
    for (const link of all) {
        const newer = result.get(link.title);
        if (newer) newer.more = (newer.more ?? 0) + 1;
        else result.set(link.title, { ...link });
    }
    return [...result.values()].slice(0, MOST);
};
/** Reports of a quarter are often sent as plain announcements */
const REPORT = /(poročilo|report|results|poslovanj).*(četrtletj|trimeseč|polletj|devet|mesec|januar|january|march|marec|junij|june|september|quarter|half|months|\bQ[1-4]\b|\bH1\b)/i;

/** Numbers from the form of SEOnet: yearly, half-yearly and quarterly reports, and statements in between */
const TYPES = ['1020', '1040', '1050', '2120'];
const ljubljana = async (isin: string, language: Language): Promise<CompanyNews> => {
    const url = (id: string) => `${SEONET}/${language === 'en' ? 'default_en.aspx' : ''}?doc=SEARCH&doc_id=${id}`;
    const [pages, types] = await Promise.all([
        Promise.all([1, 2, 3].map(n => searchSeonet(isin, language, '', n))),
        Promise.all(TYPES.map(type => searchSeonet(isin, language, type))),
    ]);
    const all = pages.flat();
    // some translate only a part
    if (language === 'en' && !types.flat().length) types.push(...await Promise.all(TYPES.map(type => searchSeonet(isin, 'sl', type))));
    const toLinks = (all: typeof types) => [...new Map(all.flat().map(a => [a.id, a])).values()].sort((a, b) => b.published.localeCompare(a.published))
        .map(({ id, title, published }) => ({ title, published, url: url(id) }));
    const reports = toLinks([...types, all.filter(a => REPORT.test(a.title))]).slice(0, MOST);
    return {
        page: `${SEONET}/${language === 'en' ? 'default_en.aspx' : ''}?doc=SEARCH`, reports,
        announcements: gather(toLinks(pages).filter(a => !reports.some(r => r.url === a.url))),
    };
};

const QUARTERS: Record<string, number> = { First: 1, Second: 2, Third: 3, Fourth: 4 };
const zagreb = async (symbol: string): Promise<CompanyNews> => {
    const [news, reports] = await Promise.all([readZagreb(symbol, 'issuer-announcements'), readZagreb(symbol, 'financial-reports')]);
    const url = (kind: string, id: string) => `${ZAGREB}/en/${kind}/view/${id}`;
    const byPeriod = new Map<string, { link: ReportLink; rank: number }>();
    for (const { id, title, rest, published } of reports) {
        const found = title.match(/(\d{4}), (?:(First|Second|Third|Fourth) quarter|Year report), (Audited|Unaudited), (Consolidated|Unconsolidated)/);
        if (!found) continue;
        const [year, quarter] = [Number(found[1]), QUARTERS[found[2]] ?? 0];
        // each comes in several files: the one of the whole group to read is the best
        const rank = (found[4] === 'Consolidated' ? 4 : 0) + (found[3] === 'Audited' ? 2 : 0) + (/PDF/.test(rest) ? 1 : 0);
        const key = `${year} ${quarter}`;
        if (rank > (byPeriod.get(key)?.rank ?? -1)) byPeriod.set(key, { rank, link: { title: null, year, quarter, published, url: url('financial-reports', id) } });
    }
    return {
        page: zagrebPage(symbol, 'issuer-announcements'),
        announcements: gather(news.slice(0, 2 * MOST).map(n => ({ title: n.title.replace(/^[^–]{2,50}? [-–] /, ''), published: n.published, url: url('issuer-announcements', n.id) }))),
        reports: [...byPeriod.values()].map(r => r.link).sort((a, b) => b.published.localeCompare(a.published)).slice(0, MOST),
    };
};

const remembered = new Map<string, { at: number; news: Promise<CompanyNews> }>();

/** Null when there is no such company */
export const companyNews = async (isin: string, language: Language): Promise<CompanyNews | null> => {
    const { rows: [stock] } = await pool.query<{ symbol: string; mic: string }>(`SELECT symbol, mic FROM stocks WHERE isin = $1 AND mic IN ('XLJU', 'XZAG') AND ${VISIBLE}`, [isin]);
    if (!stock) return null;
    const key = `${isin} ${stock.mic === 'XZAG' ? '' : language}`;
    const known = remembered.get(key);
    if (known && Date.now() - known.at < REMEMBER_MS) return known.news;
    const news = stock.mic === 'XZAG' ? zagreb(stock.symbol) : ljubljana(isin, language);
    remembered.set(key, { at: Date.now(), news });
    news.catch(() => remembered.delete(key));
    return news;
};
