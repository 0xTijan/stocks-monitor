// Looks on the websites of the exchanges for new dividends and yearly results
import axios from 'axios';
import { pool } from '../config/db';
import { earningsPerShare, readReport } from '../helpers/esef';
import { saveYear, yearOf } from './fundamentals';
import { addDividend, addResult, Dividend } from './reported';

const HOUR = 60 * 60 * 1000;
const TIMEOUT_MS = 60_000;
const LARGEST_REPORT = 200_000_000;
const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible)' };

interface Company { isin: string; symbol: string; shares: number | null; newest_year: number | null; newest_numbers: number | null; dividends_at: number; results_at: number; tried: string | null }

const LJUBLJANA = 'https://ljse.si';
const SEONET = 'https://seonet.ljse.si';
const ZAGREB = 'https://eho.zse.hr';
/** Companies with another code on the page of announcements */
const ZAGREB_CODES: Record<string, string> = { BSQR: 'MRUL' };
/** Companies that are not found by ISIN there */
const SEONET_ISSUERS: Record<string, string> = {
    SI0031102120: '434', SI0031102153: '487', SI0021117344: '32', SI0021111651: '865', SI0031104290: '976', SI0031101346: '442',
    SI0031103805: '368', SI0031108994: '1112', SI0031110453: '509', SI0031117813: '1171', SI0031118167: '1194',
};

const page = async (url: string) => (await axios.get<string>(url, { timeout: TIMEOUT_MS, responseType: 'text', headers: HEADERS })).data;
const file = async (url: string) =>
    Buffer.from((await axios.get<ArrayBuffer>(url, { timeout: 10 * TIMEOUT_MS, responseType: 'arraybuffer', maxContentLength: LARGEST_REPORT, headers: HEADERS })).data);

const textOf = (html: string) =>
    html.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\s+/g, ' ');

/** "07/23/2026" in Ljubljana, "23/07/2026" in Zagreb */
const isoDate = (text: string, [y, m, d]: [number, number, number]) => {
    const parts = text.split('/');
    return `${parts[y]}-${parts[m].padStart(2, '0')}-${parts[d].padStart(2, '0')}`;
};
const US: [number, number, number] = [2, 0, 1];
const EU: [number, number, number] = [2, 1, 0];

/** The page of a share shows its latest dividend */
const ljubljanaDividends = async ({ isin }: Company): Promise<Dividend[]> => {
    const source = `${LJUBLJANA}/en/papir/310?isin=${isin}`;
    const found = textOf(await page(source)).match(/Cash Dividend ([\d.,]+) EUR Payment Date (\S+) Record Date \S+ Ex-dividend Date (\d+\/\d+\/\d{4})/);
    if (!found) return [];
    return [{ amount: Number(found[1].replace(/,/g, '')), pay: isoDate(found[2], US), ex: isoDate(found[3], US), source }];
};

/** Decisions of shareholders' meetings have the dividend in a table */
const zagrebDividends = async ({ symbol, dividends_at }: Company): Promise<Dividend[]> => {
    const list = await page(`${ZAGREB}/en/issuer-announcements/issuer/${ZAGREB_CODES[symbol] ?? symbol}`);
    // the first time, as far back as the list that comes with the app can be old
    const since = dividends_at ? dividends_at - 72 * HOUR : Date.now() - 400 * 24 * HOUR;
    const all: Dividend[] = [];
    for (const [, id, title, time] of list.matchAll(/announcements\/view\/(\d+)">([\s\S]*?)<\/a>[\s\S]*?data-sort="(\d+)"/g)) {
        if (Number(time) * 1000 < since || !/dividend|(meeting|assembly).*(conclusion|decision|resolution)|conclusion/i.test(textOf(title))) continue;
        const source = `${ZAGREB}/en/issuer-announcements/view/${id}`;
        const blocks = textOf(await page(source)).matchAll(/Dividend variant (?:Voted|Interim)[\w ]*? Dividend type In cash Dividend value ([\d.,]+) (EUR) Ex-dividend date (\d+\/\d+\/\d{4}) Record date \S+ Payment date (\d+\/\d+\/\d{4})/g);
        for (const [, amount, currency, ex, pay] of blocks) all.push({ amount: Number(amount.replace(/,/g, '')), currency, ex: isoDate(ex, EU), pay: isoDate(pay, EU), source });
    }
    return all;
};

interface Report { id: string; published: string; source: string; files: () => Promise<string[]> }

const search = async (isin: string, language: string) => {
    const issuer = SEONET_ISSUERS[isin];
    const fields = new URLSearchParams({
        doc: 'SEARCH', language: 'en', 'field.isin': issuer ? '' : isin, 'field.issuer': issuer ?? '', 'field.words': '', 'field.doc_type': '1020', // yearly reports
        'field.page_no': '1', 'field.language': language, 'field.sort_field': 'published', 'field.sort_field_direction': 'DESC',
    });
    const { data } = await axios.post<string>(`${SEONET}/default_en.aspx`, fields.toString(), { timeout: TIMEOUT_MS, responseType: 'text', headers: { ...HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' } });
    return [...data.matchAll(/doc_id=(\d+)'\)">[\s\S]*?<td width="60">(\d+\/\d+\/\d{4})[^<]*<\/td>/g)];
};

const ljubljanaReports = async ({ isin }: Company, year: number): Promise<Report[]> => {
    const rows = [...await search(isin, 'en'), ...await search(isin, 'sl')];
    return rows.map(([, id, day]) => {
        const source = `${SEONET}/default_en.aspx?doc=SEARCH&doc_id=${id}`;
        return {
            id, published: isoDate(day, US), source,
            files: async () => [...new Set((await page(source)).match(/file\.aspx\?AttachmentID=\d+/g) ?? [])].map(f => `${SEONET}/${f}`),
        };
    }).filter(r => r.published.startsWith(String(year + 1)));
};

const zagrebReports = async ({ symbol }: Company, year: number): Promise<Report[]> => {
    const list = await page(`${ZAGREB}/en/financial-reports/issuer/${ZAGREB_CODES[symbol] ?? symbol}`);
    const rows = [...list.matchAll(/financial-reports\/view\/(\d+)">([\s\S]*?)<\/h5>([\s\S]*?)<\/tr>/g)].filter(([, , title, rest]) =>
        textOf(title).includes(`${year}, Year report, Audited`) && /fa-file-download"><\/i>\s*ZIP/.test(rest));
    // the numbers of the whole group, when there is one
    const group = rows.filter(([, , title]) => textOf(title).includes('Audited, Consolidated'));
    return (group.length ? group : rows).map(([, id, , rest]) => {
        const source = `${ZAGREB}/en/financial-reports/view/${id}`;
        return {
            id, source, published: isoDate(rest.match(/\d+\/\d+\/\d{4}/)?.[0] ?? '//', EU),
            files: async () => [...new Set((await page(source)).match(/\/fileadmin\/issuers\/[^"]+\.(?:zip|xbri?)/g) ?? [])].map(f => ZAGREB + f),
        };
    });
};

/** Looks for the yearly report when it can be expected, and reads its statements and the earnings per share */
const findResult = async (company: Company, now: Date) => {
    const year = now.getFullYear() - 1;
    const [hasEarnings, hasNumbers] = [company.newest_year, company.newest_numbers].map(y => (y ?? 0) >= year);
    if (!company.shares || (hasEarnings && hasNumbers) || now.getMonth() < 1) return;
    const tried = new Set(company.tried?.split(' '));
    const reports = await (company.isin.startsWith('HR') ? zagrebReports : ljubljanaReports)(company, year);
    for (const report of reports.filter(r => !tried.has(r.id))) {
        for (const url of await report.files()) {
            const data = await file(url);
            if (data.toString('latin1', 0, 2) !== 'PK') continue; // a zip file starts with this
            const statements = readReport(data, year, company.shares);
            if (!statements) continue;
            const [eps, found] = [earningsPerShare(statements.numbers, company.shares), yearOf(statements, report.published, report.source)];
            if (!hasNumbers && await saveYear(pool, company.isin, found, 'web')) console.log(`  ${company.symbol}: numbers of the yearly report of ${year}`);
            if (eps === null) continue;
            if (await addResult(pool, company.isin, { year, eps, currency: statements.currency, published: report.published, source: report.source }, 'web')) {
                console.log(`  ${company.symbol}: results of ${year}, ${eps} € for each share`);
            }
            return;
        }
        tried.add(report.id);
        await pool.query('UPDATE sync_state SET results_tried = $2 WHERE isin = $1', [company.isin, [...tried].slice(-20).join(' ')]);
    }
};

const findDividends = async (company: Company) => {
    for (const d of await (company.isin.startsWith('HR') ? zagrebDividends : ljubljanaDividends)(company)) {
        if (!(d.amount > 0)) continue;
        if (await addDividend(pool, company.isin, d, 'web')) console.log(`  ${company.symbol}: dividend of ${d.amount} € on ${d.ex}`);
    }
};

const run = async () => {
    const { rows } = await pool.query<Company>(
        `SELECT s.isin, s.symbol, s.quantity AS shares, st.dividends_checked_at AS dividends_at, st.results_checked_at AS results_at, st.results_tried AS tried,
                (SELECT MAX(year) FROM results r WHERE r.stock_isin = s.isin) AS newest_year,
                (SELECT MAX(year) FROM fundamentals f WHERE f.stock_isin = s.isin) AS newest_numbers
         FROM stocks s JOIN sync_state st ON st.isin = s.isin WHERE s.mic IN ('XLJU', 'XZAG') ORDER BY s.symbol`);
    const failed: string[] = [];
    // one after another, because nothing here is urgent
    for (const company of rows) {
        const now = new Date();
        try {
            // the pages of Zagreb are large
            if (now.getTime() - company.dividends_at >= (company.isin.startsWith('HR') ? 72 : 20) * HOUR) {
                await findDividends(company);
                await pool.query('UPDATE sync_state SET dividends_checked_at = $2 WHERE isin = $1', [company.isin, now.getTime()]);
            }
            if (now.getTime() - company.results_at >= 72 * HOUR) {
                await findResult(company, now);
                await pool.query('UPDATE sync_state SET results_checked_at = $2 WHERE isin = $1', [company.isin, now.getTime()]);
            }
        } catch (err) {
            failed.push(company.symbol);
            if (!axios.isAxiosError(err)) console.warn(`  ${company.symbol}:`, err);
            // without internet, the others would only make everyone wait
            else if (!err.response && failed.length >= 3) break;
        }
    }
    if (failed.length > 0) console.log(`Dividends and results could not be checked for ${failed.join(', ')}. They are tried again within an hour.`);
};

let running: Promise<void> | null = null;

export const syncReported = () => {
    running ??= run().catch(err => console.warn('Looking for dividends and results failed:', err)).finally(() => { running = null; });
    return running;
};
