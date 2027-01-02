// The news: articles of the media and of the companies' own websites, together with the official announcements
import axios from 'axios';
import { isShown, VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { NewsSource, SOURCES } from '../config/newsSources';
import { companyFinder, Named } from '../helpers/companyNames';
import { Found, publishedAt } from '../helpers/feeds';
import { ALL_ANNOUNCEMENTS } from './announcements';

const AT_ONCE = 4; // articles of one website that are opened at the same time
const MOST_OPENED = 60;

const textToSearch = (a: { title: string; summary: string | null; tags: string | null }) => [a.title, a.summary, a.tags].filter(Boolean).join('\n');

/** Websites whose list has no dates: only articles that are new are opened, for the date */
const withDates = async (found: Found[]) => {
    const missing = found.filter(f => !f.published);
    if (missing.length === 0) return found;
    const { rows } = await pool.query<{ url: string }>('SELECT url FROM articles WHERE url = ANY($1)', [missing.map(f => f.url)]);
    const known = new Set(rows.map(r => r.url));
    const unknown = missing.filter(f => !known.has(f.url)).slice(0, MOST_OPENED);
    for (let i = 0; i < unknown.length; i += AT_ONCE) {
        await Promise.all(unknown.slice(i, i + AT_ONCE).map(async f => { f.published = await publishedAt(f.url).catch(() => null); }));
    }
    return found.filter(f => f.published);
};

type Finder = ReturnType<typeof companyFinder>;
const companiesOf = async (): Promise<{ companies: Named[]; find: Finder }> => {
    const { rows } = await pool.query<Named>(`SELECT isin, symbol, COALESCE(name, symbol) AS name FROM stocks WHERE mic IN ('XLJU', 'XZAG')`);
    return { companies: rows, find: companyFinder(rows) };
};

/** Saves what is about business or about a company. Returns how many are new. */
const saveFrom = async (source: NewsSource, companies: Named[], find: Finder) => {
    const own = companies.find(c => c.symbol === source.symbol)?.isin;
    const found = await withDates((await source.read()).filter(f => !source.skip?.test(f.url)));
    const now = new Date();
    const articles = [...new Map(found.map(f => [f.url, f])).values()].map(f => {
        const tags = f.tags.join(', ') || null;
        return {
            url: f.url, title: f.title, summary: f.summary || null, tags, day_only: f.dayOnly ?? false,
            published: f.published && f.published < now ? f.published : now, // some are planned ahead, or have a wrong time zone
            business: !source.business || source.business.test(f.url),
            isins: [...new Set([...(own ? [own] : []), ...find(textToSearch({ title: f.title, summary: f.summary, tags }))])],
        };
    }).filter(a => a.business || a.isins.length > 0);
    if (articles.length === 0) return 0;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { rows } = await client.query<{ id: string; url: string; is_new: boolean }>(
            `INSERT INTO articles (source, url, published, day_only, title, summary, tags, business)
             SELECT $1, url, published, day_only, title, summary, tags, business
             FROM jsonb_to_recordset($2::jsonb) AS x(url text, published timestamptz, day_only boolean, title text, summary text, tags text, business boolean)
             ON CONFLICT (url) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, tags = EXCLUDED.tags, business = EXCLUDED.business
             RETURNING id, url, xmax = 0 AS is_new`, [source.id, JSON.stringify(articles)]);
        const ids = new Map(rows.map(r => [r.url, r.id]));
        await connect(client, articles.map(a => ({ id: ids.get(a.url)!, isins: a.isins })));
        await client.query('COMMIT');
        return rows.filter(r => r.is_new).length;
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};

const connect = async (db: Pick<typeof pool, 'query'>, articles: { id: string; isins: string[] }[]) => {
    await db.query('DELETE FROM article_stocks WHERE article_id = ANY($1::bigint[])', [articles.map(a => a.id)]);
    const pairs = articles.flatMap(a => a.isins.map(isin => [a.id, isin]));
    await db.query('INSERT INTO article_stocks (article_id, stock_isin) SELECT * FROM unnest($1::bigint[], $2::text[])', [pairs.map(p => p[0]), pairs.map(p => p[1])]);
};

/** Saved articles are looked through once after each start, because the rules for the names may have become better */
const findAgain = async (companies: Named[], find: Finder) => {
    const { rows } = await pool.query<{ id: string; source: string; title: string; summary: string | null; tags: string | null; isins: string[] }>(
        `SELECT a.id, a.source, a.title, a.summary, a.tags, COALESCE(array_agg(s.stock_isin::text) FILTER (WHERE s.stock_isin IS NOT NULL), '{}') AS isins
         FROM articles a LEFT JOIN article_stocks s ON s.article_id = a.id GROUP BY a.id`);
    const own = new Map(SOURCES.map(s => [s.id, companies.find(c => c.symbol === s.symbol)?.isin]));
    const changed = rows.flatMap(a => {
        const first = own.get(a.source);
        const isins = [...new Set([...(first ? [first] : []), ...find(textToSearch(a))])];
        return [...isins].sort().join() === [...a.isins].sort().join() ? [] : [{ id: a.id, isins }];
    });
    if (changed.length > 0) await connect(pool, changed);
};

let lookedAgain = false;
const run = async () => {
    const { companies, find } = await companiesOf();
    if (!lookedAgain) { await findAgain(companies, find); lookedAgain = true; }
    const results = await Promise.all(SOURCES.map(async source => {
        try {
            const count = await saveFrom(source, companies, find);
            await pool.query('INSERT INTO news_sources (source, read_at, error) VALUES ($1, now(), NULL) ON CONFLICT (source) DO UPDATE SET read_at = now(), error = NULL', [source.id]);
            return { count, failed: '' };
        } catch (err) {
            const message = axios.isAxiosError(err) ? (err.response ? `HTTP ${err.response.status}` : err.code ?? 'no connection') : String(err instanceof Error ? err.message : err);
            await pool.query('INSERT INTO news_sources (source, error) VALUES ($1, $2) ON CONFLICT (source) DO UPDATE SET error = EXCLUDED.error', [source.id, message.slice(0, 200)]);
            return { count: 0, failed: `${source.name} (${message.slice(0, 80)})` };
        }
    }));
    const failed = results.flatMap(r => r.failed || []);
    console.log(`News: ${results.reduce((sum, r) => sum + r.count, 0)} new articles.${failed.length > 0 ? ` Could not read ${failed.join(', ')}. Tried again within an hour.` : ''}`);
};

let running: Promise<void> | null = null;
export const syncNews = () => {
    running ??= run().catch(err => console.warn('Looking for news failed:', err)).finally(() => { running = null; });
    return running;
};

const shownSources = SOURCES.filter(s => isShown(s.mic));
export const EXCHANGE = 'exchange';

export interface NewsQuery {
    /** For announcements, which Ljubljana has in both */
    language: 'en' | 'sl';
    /** About companies, or everything else */
    topic?: 'companies' | 'economy';
    isins?: string[];
    /** Ids of sources, or EXCHANGE for official announcements */
    sources?: string[];
    search?: string;
    /** `next` of the page before */
    after?: string;
    limit: number;
}

/** Search without regard to capital letters and the marks above letters */
const folded = (sql: string) => `translate(lower(${sql}), 'čšžćđ', 'cszcd')`;

/** The newest first. What is only about companies that are hidden (SHOW_ONLY) is left out. */
export const readNews = async ({ language, topic, isins, sources, search, after, limit }: NewsQuery) => {
    const [published, key] = after?.split('|') ?? [];
    const { rows } = await pool.query(
        `WITH shown AS (SELECT isin, name FROM stocks WHERE ${VISIBLE}),
         ${ALL_ANNOUNCEMENTS('$1')},
         everything AS (
             SELECT 'a' || a.id AS key, a.source, a.published, a.day_only, a.title, a.summary, a.url, a.business, 0 AS more,
                 ARRAY(SELECT s.stock_isin::text FROM article_stocks s JOIN shown ON shown.isin = s.stock_isin WHERE s.article_id = a.id ORDER BY 1) AS isins
             FROM articles a
             WHERE a.source = ANY($2) AND (EXISTS (SELECT 1 FROM article_stocks s JOIN shown ON shown.isin = s.stock_isin WHERE s.article_id = a.id)
                 OR (a.business AND NOT EXISTS (SELECT 1 FROM article_stocks s WHERE s.article_id = a.id)))
             UNION ALL
             SELECT 'e' || stock_isin || language || id, '${EXCHANGE}', published::timestamp AT TIME ZONE 'UTC', TRUE, title, NULL, url, TRUE, more::int, ARRAY[stock_isin::text]
             FROM all_announcements
         )
         SELECT * FROM everything e
         WHERE ($3::text IS NULL OR (cardinality(isins) > 0) = ($3 = 'companies'))
           AND ($4::text[] IS NULL OR isins && $4)
           AND ($5::text[] IS NULL OR source = ANY($5))
           AND ($6::text IS NULL OR strpos(${folded(`concat_ws(' ', title, summary, (SELECT string_agg(name, ' ') FROM shown WHERE isin = ANY(e.isins)))`)}, ${folded('$6')}) > 0)
           AND ($7::timestamptz IS NULL OR (published, key) < ($7::timestamptz, $8::text))
         ORDER BY published DESC, key DESC LIMIT $9`,
        [language, shownSources.map(s => s.id), topic ?? null, isins ?? null, sources ?? null, search || null, published ?? null, key ?? null, limit + 1]);
    const items = rows.slice(0, limit);
    const last = items.at(-1);
    return {
        items: items.map(({ key: id, source, published: at, day_only, title, summary, url, more, isins: about }) => ({ id, source, published: at, dayOnly: day_only, title, summary, url, more, isins: about })),
        next: rows.length > limit && last ? `${last.published.toISOString()}|${last.key}` : null,
    };
};

/** Each source with when it was last read, and what went wrong if it was not */
export const newsSources = async () => {
    const { rows } = await pool.query<{ source: string; read_at: Date | null; error: string | null }>('SELECT * FROM news_sources');
    return shownSources.map(({ id, name, language }) => {
        const state = rows.find(r => r.source === id);
        return { id, name, language, readAt: state?.read_at ?? null, error: state?.error ?? null };
    });
};
