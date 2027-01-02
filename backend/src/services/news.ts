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

const PAUSE_MS = 60_000;
let finished = 0;
let running: Promise<void> | null = null;
/** Not more than once a minute, because the user can ask for it too */
export const syncNews = () => {
    if (Date.now() - finished < PAUSE_MS) return Promise.resolve();
    running ??= run().catch(err => console.warn('Looking for news failed:', err)).finally(() => { running = null; finished = Date.now(); });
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
    /** Moments between which it was published */
    from?: string; until?: string;
    /** What came after this moment is new */
    since?: string;
    onlyNew?: boolean;
    onlySaved?: boolean;
    /** `next` of the page before */
    after?: string;
    limit: number;
}

/** Search without regard to capital letters and the marks above letters */
const folded = (sql: string) => `translate(lower(${sql}), 'čšžćđ', 'cszcd')`;

/** Older ones are not new, also when they were only found now */
const FRESH_DAYS = 14;
/**
 * Common table expressions that end in `everything`. $1 is the language, $2 the sources, $3 the moment after which something is new.
 * What is only about companies that are hidden (SHOW_ONLY) is left out. Saved announcements don't depend on the language.
 */
const EVERYTHING = (onlySaved = false) => `shown AS (SELECT isin, name FROM stocks WHERE ${VISIBLE}),
     ${ALL_ANNOUNCEMENTS('$1')},
     both_kinds AS (
         SELECT 'a' || a.id AS id, a.source, a.published, a.day_only, a.title, a.summary, a.url, 0 AS more, a.added_at,
             ARRAY(SELECT s.stock_isin::text FROM article_stocks s JOIN shown ON shown.isin = s.stock_isin WHERE s.article_id = a.id ORDER BY 1) AS isins
         FROM articles a
         WHERE a.source = ANY($2) AND (EXISTS (SELECT 1 FROM article_stocks s JOIN shown ON shown.isin = s.stock_isin WHERE s.article_id = a.id)
             OR (a.business AND NOT EXISTS (SELECT 1 FROM article_stocks s WHERE s.article_id = a.id)))
         UNION ALL
         SELECT 'e' || stock_isin || language || id, '${EXCHANGE}', published::timestamp AT TIME ZONE 'UTC', TRUE, title, NULL, url, ${onlySaved ? '0' : 'more::int'}, added_at, ARRAY[stock_isin::text]
         FROM ${onlySaved ? 'own' : 'all_announcements'}
     ), everything AS (
         SELECT b.*, m.saved_at IS NOT NULL AS saved, m.opened_at IS NOT NULL AS opened,
             $3::timestamptz IS NOT NULL AND b.added_at > $3 AND b.published > now() - interval '${FRESH_DAYS} days' AND b.more = 0 AS is_new
         FROM both_kinds b ${onlySaved ? 'JOIN' : 'LEFT JOIN'} news_marks m ON m.id = b.id ${onlySaved ? 'AND m.saved_at IS NOT NULL' : ''}
     )`;
const shownIds = shownSources.map(s => s.id);

/** The newest first */
export const readNews = async (q: NewsQuery) => {
    const [published, id] = q.after?.split('|') ?? [];
    const { rows } = await pool.query(
        `WITH ${EVERYTHING(q.onlySaved)}
         SELECT * FROM everything e
         WHERE ($4::text IS NULL OR (cardinality(isins) > 0) = ($4 = 'companies'))
           AND ($5::text[] IS NULL OR isins && $5)
           AND ($6::text[] IS NULL OR source = ANY($6))
           AND ($7::text IS NULL OR strpos(${folded(`concat_ws(' ', title, summary, (SELECT string_agg(name, ' ') FROM shown WHERE isin = ANY(e.isins)))`)}, ${folded('$7')}) > 0)
           AND ($8::timestamptz IS NULL OR published >= $8) AND ($9::timestamptz IS NULL OR published < $9)
           AND (NOT $10 OR is_new)
           AND ($11::timestamptz IS NULL OR (published, id) < ($11::timestamptz, $12::text))
         ORDER BY published DESC, id DESC LIMIT $13`,
        [q.language, shownIds, q.since ?? null, q.topic ?? null, q.isins ?? null, q.sources ?? null, q.search || null, q.from ?? null, q.until ?? null, q.onlyNew ?? false,
            published ?? null, id ?? null, q.limit + 1]);
    const items = rows.slice(0, q.limit);
    const last = items.at(-1);
    return {
        items: items.map(r => ({
            id: r.id, source: r.source, published: r.published, dayOnly: r.day_only, title: r.title, summary: r.summary, url: r.url, more: r.more,
            isins: r.isins, isNew: r.is_new, saved: r.saved, opened: r.opened,
        })),
        next: rows.length > q.limit && last ? `${last.published.toISOString()}|${last.id}` : null,
    };
};

const MOST_TITLES = 2000;
/** Everything about one company, with only what a mark on a chart needs. The newest first. */
export const readTitles = async (language: 'en' | 'sl', isin: string) => {
    const { rows } = await pool.query(`WITH ${EVERYTHING()} SELECT published, day_only, title FROM everything WHERE $4 = ANY(isins) ORDER BY published DESC, id DESC LIMIT ${MOST_TITLES}`, [language, shownIds, null, isin]);
    return rows.map(r => ({ published: r.published, dayOnly: r.day_only, title: r.title }));
};

const WEEK_DAYS = 7;
const MOST_COMPANIES = 8;
/** How much is new, when the last one came, which companies were in the news of the week, and how the sources are doing */
export const newsOverview = async (language: 'en' | 'sl', since?: string) => {
    const [{ rows: [{ count, newest, top }] }, sources] = await Promise.all([pool.query(
        `WITH ${EVERYTHING()},
         named AS (
             SELECT unnest(isins) AS isin, COUNT(*)::int AS count FROM everything
             WHERE published > now() - interval '${WEEK_DAYS} days' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT ${MOST_COMPANIES}
         )
         SELECT (SELECT COUNT(*)::int FROM everything WHERE is_new AND NOT opened) AS count, (SELECT MAX(added_at) FROM everything) AS newest,
             (SELECT COALESCE(json_agg(named), '[]') FROM named) AS top`, [language, shownIds, since ?? null]), newsSources()]);
    return { new: count, newest, top, sources };
};

/** Only what is given changes */
export const markNews = (id: string, { saved, opened }: { saved?: boolean; opened?: boolean }) => pool.query(
    `INSERT INTO news_marks (id, saved_at, opened_at) VALUES ($1, CASE WHEN $2::boolean THEN now() END, CASE WHEN $3::boolean THEN now() END)
     ON CONFLICT (id) DO UPDATE SET
         saved_at = CASE WHEN $2 IS NULL THEN news_marks.saved_at WHEN $2 THEN COALESCE(news_marks.saved_at, now()) END,
         opened_at = CASE WHEN $3 IS NULL THEN news_marks.opened_at WHEN $3 THEN now() END`, [id, saved ?? null, opened ?? null]);

/** Each source with when it was last read, and what went wrong if it was not */
const newsSources = async () => {
    const { rows } = await pool.query<{ source: string; read_at: Date | null; error: string | null }>('SELECT * FROM news_sources');
    return shownSources.map(({ id, name, language }) => {
        const state = rows.find(r => r.source === id);
        return { id, name, language, readAt: state?.read_at ?? null, error: state?.error ?? null };
    });
};
