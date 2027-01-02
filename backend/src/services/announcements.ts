// Titles and links of what all companies published. The documents stay on the websites of the exchanges.
import { VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { Announcement, readNewestInZagreb, searchSeonet, seonetUrl, withoutName, ZAGREB } from '../helpers/exchangePages';

const SHOWN_DAYS = 120;
type Language = 'en' | 'sl';

const save = async (isin: string, language: Language, all: Announcement[], url: (id: string) => string) => {
    const rows = all.filter(a => a.title).map(a => ({ id: Number(a.id), published: a.published, title: a.title, url: url(a.id) }));
    if (rows.length === 0) return;
    await pool.query(
        `INSERT INTO announcements (stock_isin, language, id, published, title, url)
         SELECT $1, $2, id, published, title, url FROM jsonb_to_recordset($3::jsonb) AS x(id int, published date, title text, url text)
         ON CONFLICT (stock_isin, language, id) DO UPDATE SET title = EXCLUDED.title, published = EXCLUDED.published
         WHERE (announcements.title, announcements.published) IS DISTINCT FROM (EXCLUDED.title, EXCLUDED.published)`,
        [isin, language, JSON.stringify(rows)]);
};

/** The newest page of a company in Ljubljana, in both languages because not everything is translated */
export const checkLjubljana = async (isin: string) => {
    for (const language of ['sl', 'en'] as const) await save(isin, language, await searchSeonet(isin, language, ''), id => seonetUrl(id, language));
};

const zagrebUrl = (id: string) => `${ZAGREB}/en/issuer-announcements/view/${id}`;
export const saveZagreb = (isin: string, rows: Announcement[]) => save(isin, 'en', rows.map(r => ({ ...r, title: withoutName(r.title) })), zagrebUrl);
/** One small page with the newest of all companies, because the page of a single one is large */
export const checkNewestInZagreb = async () => {
    const { rows } = await pool.query<{ isin: string; symbol: string }>(`SELECT isin, symbol FROM stocks WHERE mic = 'XZAG'`);
    const newest = await readNewestInZagreb();
    for (const { isin, symbol } of rows) await saveZagreb(isin, newest.filter(n => n.symbol === symbol));
};

/**
 * Common table expressions that end in `all_announcements`. Of those with the same title, as companies that buy their own shares
 * send every week, only the newest stays, with how many more there are. `language` is a parameter, `where` narrows the days.
 */
export const ALL_ANNOUNCEMENTS = (language: string, where = 'TRUE') => `own AS (
             SELECT a.* FROM announcements a JOIN stocks s ON s.isin = a.stock_isin WHERE ${VISIBLE} AND ${where}
         ), best AS ( -- a company without anything in this language is shown in the other one
             SELECT o.* FROM own o WHERE language = ${language} OR NOT EXISTS (SELECT 1 FROM own b WHERE b.stock_isin = o.stock_isin AND b.language = ${language})
         ), counted AS (
             SELECT *, COUNT(*) OVER same - 1 AS more, ROW_NUMBER() OVER (same ORDER BY id DESC) AS place FROM best WINDOW same AS (PARTITION BY stock_isin, LOWER(title))
         ), all_announcements AS (SELECT * FROM counted WHERE place = 1)`;

/** Of the last months, the newest first */
export const allAnnouncements = async (language: Language) => {
    const { rows } = await pool.query(
        `WITH ${ALL_ANNOUNCEMENTS('$1', `published >= CURRENT_DATE - ${SHOWN_DAYS}::int`)}
         SELECT stock_isin AS isin, id, published, title, url, more::int FROM all_announcements ORDER BY published DESC, id DESC`, [language]);
    return rows;
};
