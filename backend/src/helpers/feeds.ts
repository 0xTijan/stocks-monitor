// Reads the newest articles of a website: from its feed (RSS), or from the page that lists them when it has no feed
import { page, textOf } from './exchangePages';

export interface Found {
    url: string; title: string; summary: string;
    /** Null when only the article itself tells */
    published: Date | null;
    /** The source gives no time */
    dayOnly?: boolean;
    tags: string[];
}

const LONGEST = 400;
/** Feeds have HTML inside of XML, so there is something to decode twice */
const plain = (xml: string) => textOf(textOf(xml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1'))).replace(/\s+/g, ' ').trim();
const short = (text: string) => (text.length <= LONGEST ? text : `${text.slice(0, LONGEST).replace(/\s+\S*$/, '')}…`);

/** Without what is only there to count visitors, so that the same article always has the same address */
const cleanUrl = (text: string, base: string) => {
    const url = new URL(text, base);
    if (!/^https?:$/.test(url.protocol)) throw new Error(`Not a link: ${text}`);
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|at_)/.test(name)) url.searchParams.delete(name);
    url.hash = '';
    url.pathname = url.pathname.replace(/^\/{2,}/, '/');
    return url.toString();
};

const tag = (xml: string, name: string) => xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))?.[1] ?? '';

export const readFeed = async (url: string): Promise<Found[]> => {
    const items = (await page(url)).match(/<item\b[\s\S]*?<\/item>/g);
    if (!items) throw new Error('This is not a feed with articles');
    return items.flatMap(item => {
        const published = new Date(plain(tag(item, 'pubDate')));
        const [title, link] = [plain(tag(item, 'title')), plain(tag(item, 'link'))];
        if (!title || !link || Number.isNaN(published.getTime())) return [];
        const tags = [...item.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/g)].map(m => plain(m[1]));
        return [{ url: cleanUrl(link, url), title, summary: short(plain(tag(item, 'description'))), published, tags }];
    });
};

/** "12. 11. 2026" */
const dayOf = (text: string) => {
    const [, d, m, y] = text.match(/(\d{1,2})\. ?(\d{1,2})\. ?(\d{4})/) ?? [];
    return y ? new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}T00:00:00Z`) : null;
};
/** Cards of a page: each part has a link, a date, a title and a short text */
const cards = (parts: string[], base: string, link: RegExp, date: RegExp, title: RegExp, summary: RegExp): Found[] => {
    const found = parts.flatMap(part => {
        const [url, day, name] = [link, date, title].map(r => part.match(r)?.[1] ?? '');
        const published = dayOf(day);
        return url && name && published ? [{ url: cleanUrl(url, base), title: plain(name), summary: short(plain(part.match(summary)?.[1] ?? '')), published, dayOnly: true, tags: [] }] : [];
    });
    if (found.length === 0) throw new Error('The page looks different than expected');
    return found;
};

export const readKrka = async () => {
    const base = 'https://www.krka.biz/';
    return cards((await page(base)).split('<div class="info-block">').slice(1), base,
        /href="(\/media-center\/news\/[^"]+)"/, /info-block__meta">([^<]*)</, /info-block__title">([\s\S]*?)<\/h3>/, /info-block__desc">([\s\S]*?)<\/div>/);
};
export const readNlb = async () => {
    const base = 'https://www.nlbgroup.com/int-en/media-center/press-releases';
    return cards((await page(base)).split('<article class="nlb-news-article').slice(1), base,
        /href="([^"]*\/press-releases\/[^"]+)"/, /<span class="small[^>]*>([^<]*)</, /<h3[^>]*>([\s\S]*?)<\/h3>/, /<p[^>]*>([\s\S]*?)<\/p>/);
};

const LIDER = 'https://lidermedia.hr';
export const readLider = async (): Promise<Found[]> => {
    const found = new Map<string, Found>();
    for (const section of ['tvrtke-i-trzista', 'biznis-i-politika', 'financije']) {
        const html = await page(`${LIDER}/${section}/`);
        for (const [, link, inside] of html.matchAll(/<a[^>]*href="(\/[^"]+\/[^"]+\/)"[^>]*>\s*(<div class="se-card--head">[\s\S]*?)<\/a>/g)) {
            const url = cleanUrl(link, LIDER);
            const title = plain(inside.match(/se-card--head">([\s\S]*?)<\/div>/)?.[1] ?? '');
            if (title) found.set(url, { url, title, summary: short(plain(inside.match(/se-card--subhead">([\s\S]*?)<\/div>/)?.[1] ?? '')), published: null, tags: [] });
        }
    }
    if (found.size === 0) throw new Error('The page looks different than expected');
    return [...found.values()];
};
/** Lider writes "+02:00" in winter too, so only the clock counts, as the time in Zagreb */
const inZagreb = (clock: string) => ['+01:00', '+02:00'].map(zone => new Date(clock + zone))
    .find(date => !Number.isNaN(date.getTime()) && date.toLocaleString('sv-SE', { timeZone: 'Europe/Zagreb' }).replace(' ', 'T') === clock) ?? null;
/** The day and time from the head of an article in Lider */
export const publishedAt = async (url: string) =>
    inZagreb((await page(url)).match(/<meta[^>]*article:published_time"[^>]*content="([\dT:-]{19})/)?.[1] ?? '');
