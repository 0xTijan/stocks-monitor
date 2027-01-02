// The pages where the exchanges publish what companies report: SEOnet in Ljubljana, EHO in Zagreb
import axios from 'axios';

const TIMEOUT_MS = 60_000;
const LARGEST_REPORT = 200_000_000;
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible)' };

export const SEONET = 'https://seonet.ljse.si';
export const ZAGREB = 'https://eho.zse.hr';
/** Companies with another code on the page of announcements */
const ZAGREB_CODES: Record<string, string> = { BSQR: 'MRUL' };
/** Companies that are not found by ISIN there */
const SEONET_ISSUERS: Record<string, string> = {
    SI0031102120: '434', SI0031102153: '487', SI0021117344: '32', SI0021111651: '865', SI0031104290: '976', SI0031101346: '442',
    SI0031103805: '368', SI0031108994: '1112', SI0031110453: '509', SI0031117813: '1171', SI0031118167: '1194',
};

export const page = async (url: string) => (await axios.get<string>(url, { timeout: TIMEOUT_MS, responseType: 'text', headers: HEADERS })).data;
export const file = async (url: string) =>
    Buffer.from((await axios.get<ArrayBuffer>(url, { timeout: 10 * TIMEOUT_MS, responseType: 'arraybuffer', maxContentLength: LARGEST_REPORT, headers: HEADERS })).data);

const ENTITIES: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&lt;': '<', '&gt;': '>', '&ndash;': '–', '&apos;': "'", '&mdash;': '—', '&hellip;': '…', '&rsquo;': '’', '&lsquo;': '‘', '&rdquo;': '”', '&ldquo;': '“', '&bdquo;': '„', '&raquo;': '»', '&laquo;': '«', '&euro;': '€' };
export const textOf = (html: string) =>
    html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\s+/g, ' ')
        .replace(/&(?:#(\d+)|#x([\da-f]+)|[a-z]+);/gi, (all, n, hex) => (n || hex ? String.fromCodePoint(Number(n ?? `0x${hex}`)) : ENTITIES[all] ?? all));

/** "07/23/2026" in Ljubljana, "23/07/2026" in Zagreb */
export const isoDate = (text: string, [y, m, d]: [number, number, number]) => {
    const parts = text.split('/');
    return `${parts[y]}-${parts[m].padStart(2, '0')}-${parts[d].padStart(2, '0')}`;
};
export const US: [number, number, number] = [2, 0, 1];
export const EU: [number, number, number] = [2, 1, 0];

export const zagrebPage = (symbol: string, kind: 'issuer-announcements' | 'financial-reports') => `${ZAGREB}/en/${kind}/issuer/${ZAGREB_CODES[symbol] ?? symbol}`;

export interface Announcement { id: string; published: string; title: string }
/** One page of what a company published on SEOnet, the newest first. `type` is a number from the form there, or empty for everything. */
export const searchSeonet = async (isin: string, language: 'en' | 'sl', type: string, pageNo = 1): Promise<Announcement[]> => {
    const issuer = SEONET_ISSUERS[isin];
    const fields = new URLSearchParams({
        doc: 'SEARCH', language: 'en', 'field.isin': issuer ? '' : isin, 'field.issuer': issuer ?? '', 'field.words': '', 'field.doc_type': type,
        'field.page_no': String(pageNo), 'field.language': language, 'field.sort_field': 'published', 'field.sort_field_direction': 'DESC',
    });
    const { data } = await axios.post<string>(`${SEONET}/default_en.aspx`, fields.toString(), { timeout: TIMEOUT_MS, responseType: 'text', headers: { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' } });
    return [...data.matchAll(/doc_id=(\d+)'\)">([\s\S]*?)<\/tr>/g)].flatMap(([, id, row]) => {
        const day = row.match(/<td width="60">(\d+\/\d+\/\d{4})/)?.[1];
        // date, company, mark, title, number
        const title = textOf([...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)][4]?.[1] ?? '').trim();
        return day ? [{ id, published: isoDate(day, US), title }] : [];
    });
};
export const seonetUrl = (id: string, language: 'en' | 'sl') => `${SEONET}/${language === 'en' ? 'default_en.aspx' : ''}?doc=SEARCH&doc_id=${id}`;

/** Titles in Zagreb start with the name of the company */
export const withoutName = (title: string) => title.replace(/^[^–]{2,50}? [-–] /, '');
/** The newest announcements of all companies there. Only those with a document tell which company it is. */
export const readNewestInZagreb = async (): Promise<(Announcement & { symbol: string })[]> =>
    (await page(`${ZAGREB}/en/issuer-announcements`)).split('<div class="list-group-item ').slice(1).flatMap(item => {
        const [, id, title] = item.match(/issuer-announcements\/view\/(\d+)">([\s\S]*?)<\/a>/) ?? [];
        const day = item.match(/(\d+\/\d+\/\d{4}) \d+:/)?.[1];
        const code = item.match(/\/fileadmin\/issuers\/([^/"]+)\//)?.[1];
        if (!id || !day || !code) return [];
        const symbol = Object.keys(ZAGREB_CODES).find(s => ZAGREB_CODES[s] === code) ?? code;
        return [{ id, symbol, published: isoDate(day, EU), title: textOf(title).trim() }];
    });
/** Rows of a list in Zagreb: of announcements or of financial reports */
export const readZagreb = async (symbol: string, kind: 'issuer-announcements' | 'financial-reports') =>
    [...(await page(zagrebPage(symbol, kind))).matchAll(/\/view\/(\d+)">([\s\S]*?)<\/a>([\s\S]*?)<\/tr>/g)].map(([, id, title, rest]) => ({
        id, title: textOf(title).trim(), rest, time: Number(rest.match(/data-sort="(\d+)"/)?.[1] ?? 0) * 1000,
        published: isoDate(rest.match(/\d+\/\d+\/\d{4}/)?.[0] ?? '//', EU),
    }));
