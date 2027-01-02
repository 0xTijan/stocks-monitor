// What companies report: dividends, and earnings per share of each year
import type { PoolClient } from 'pg';
import { VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { InvalidInput, isDate } from '../helpers/input';
import { inTransaction } from '../helpers/transaction';
import { Db, HRK_PER_EUR, SPLITS } from './priceStore';

export interface Dividend { ex: string; pay?: string | null; amount: number; currency?: string; source?: string | null }
export interface Result { year: number; eps: number; currency?: string; published: string; source?: string | null }

/** scripts/reported.json, by symbol */
export type ReportedFile = Record<string, { isin: string; yieldFrom: string | null; dividends: Dividend[]; results: Result[] }>;

type Origin = 'list' | 'web';

/** Saves a dividend unless it is already there. The same one can be announced with a date that is a few days off. */
export const addDividend = async (db: Db, isin: string, d: Dividend, origin: Origin) => {
    const { rowCount } = await db.query(
        `INSERT INTO dividends (stock_isin, ex_date, pay_date, amount, currency, source, origin)
         SELECT $1, $2::date, $3::date, $4::numeric, $5, $6, $7 WHERE NOT EXISTS (
             SELECT 1 FROM dividends WHERE stock_isin = $1 AND ABS(ex_date - $2::date) <= 10
                 AND (origin = 'user' AND NOT hidden OR amount = $4::numeric AND (pay_date IS NULL OR $3::date IS NULL OR ABS(pay_date - $3::date) <= 10)))`,
        [isin, d.ex, d.pay ?? null, d.amount, d.currency ?? 'EUR', d.source ?? null, origin]);
    return rowCount === 1;
};

/** Saves the result of a year unless there is one */
export const addResult = async (db: Db, isin: string, r: Result, origin: Origin) => {
    const { rowCount } = await db.query(
        `INSERT INTO results (stock_isin, year, eps, currency, published, source, origin) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT DO NOTHING`,
        [isin, r.year, r.eps, r.currency ?? 'EUR', r.published, r.source ?? null, origin]);
    return rowCount === 1;
};

/** Brings the database in line with the list that comes with the app. What the user typed or deleted stays. */
export const importReported = async (client: PoolClient, file: ReportedFile) => {
    const { rows } = await client.query('SELECT isin FROM stocks');
    const known = new Set(rows.map(r => r.isin));
    for (const table of ['dividends', 'results']) await client.query(`DELETE FROM ${table} WHERE origin = 'list' AND NOT hidden`);
    for (const { isin, yieldFrom, dividends, results } of Object.values(file)) {
        if (!known.has(isin)) continue;
        await client.query('UPDATE stocks SET yield_from = $2 WHERE isin = $1', [isin, yieldFrom]);
        for (const d of dividends) await addDividend(client, isin, d, 'list');
        for (const r of results) await addResult(client, isin, r, 'list');
    }
};

/** In euros for one of today's shares, on the same scale as the saved prices */
const today = (isin: string, amount: number, currency: string, date: string) => {
    const split = SPLITS[isin];
    return amount / (currency === 'HRK' ? HRK_PER_EUR : 1) / (split && date < split.firstDay ? split.factor : 1);
};

interface DividendRow { id: number; isin: string; ex: string; pay: string | null; amount: number; currency: string; source: string | null; typed: boolean }
interface ResultRow { id: number; isin: string; year: number; eps: number; currency: string; published: string; source: string | null; typed: boolean }

const load = async (isin?: string) => {
    const where = `NOT hidden AND stock_isin IN (SELECT isin FROM stocks WHERE ${VISIBLE})${isin ? ' AND stock_isin = $1' : ''}`;
    const values = isin ? [isin] : [];
    const [{ rows: dividends }, { rows: results }] = await Promise.all([
        pool.query<DividendRow>(
            `SELECT id, stock_isin AS isin, ex_date AS ex, pay_date AS pay, amount::float8, currency, source, origin = 'user' AS typed
             FROM dividends WHERE ${where} ORDER BY stock_isin, ex_date, pay_date`, values),
        pool.query<ResultRow>(
            `SELECT id, stock_isin AS isin, year, eps::float8, currency, published, source, origin = 'user' AS typed
             FROM results WHERE ${where} ORDER BY stock_isin, published, year`, values),
    ]);
    return {
        dividends: dividends.map(d => ({ ...d, now: today(d.isin, d.amount, d.currency, d.ex) })),
        results: results.map(r => ({ ...r, now: today(r.isin, r.eps, r.currency, r.published) })),
    };
};

/** Dividends and earnings of every company */
export const allOfThem = () => load();
/** Earnings per share of every company */
export const allResults = async () => (await load()).results;

/** For scripts (see Reported in parser/evaluator_core/src/market.rs) */
export const allReported = async () => {
    const [{ dividends, results }, { rows: stocks }] = await Promise.all([
        load(),
        pool.query<{ isin: string; yield_from: string | null }>(`SELECT isin, yield_from FROM stocks WHERE ${VISIBLE} AND mic <> 'METAL'`),
    ]);
    return Object.fromEntries(stocks.map(({ isin, yield_from }) => {
        const paid = dividends.filter(d => d.isin === isin);
        return [isin, {
            // of a company without a source, only what was typed in is known
            yield_from: yield_from ?? paid[0]?.ex ?? null,
            dividends: paid.map(d => [d.ex, d.now]),
            results: results.filter(r => r.isin === isin).map(r => [r.published, r.now]),
        }];
    }));
};

/** For the window of a company, the newest first */
export const reportedOf = async (isin: string) => {
    const { dividends, results } = await load(isin);
    return { dividends: dividends.reverse(), results: results.reverse() };
};

const number = (value: unknown, allowed: (n: number) => boolean, message: string) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e6 || !allowed(value)) throw new InvalidInput(message);
    return value;
};
const date = (value: unknown, message: string) => {
    if (!isDate(value) || value < '1990-01-01') throw new InvalidInput(message);
    return value;
};
const notInTheFuture = (day: string) => {
    // a day of room, because the date here can be behind the one in the browser
    if (Date.parse(day) > Date.now() + 86_400_000) throw new InvalidInput('This day has not come yet.');
    return day;
};

const cleanDividend = (body: any) => {
    const ex = date(body?.ex, 'Choose the day from which buyers no longer get the dividend.');
    return [ex, body.pay ? date(body.pay, 'Choose a date.') : null, number(body.amount, n => n > 0, 'Enter the dividend for one share, more than 0.')];
};
const cleanResult = (body: any) => {
    const year = number(body?.year, n => Number.isInteger(n) && n >= 1990 && n <= new Date().getFullYear(), 'Enter the year of the results.');
    const eps = number(body.eps, () => true, 'Enter the earnings for one share. A loss has a minus.');
    const published = notInTheFuture(date(body.published, 'Choose the day when the results were published.'));
    if (published < `${year}-06-01`) throw new InvalidInput('Results are published after the end of the year.');
    return [year, eps, published];
};

/** What was typed in replaces what was there. Something from a list or the web is only hidden, so that it is not added again. */
const remove = async (db: Db, table: 'dividends' | 'results', id: number) => {
    await db.query(`DELETE FROM ${table} WHERE id = $1 AND origin = 'user'`, [id]);
    await db.query(`UPDATE ${table} SET hidden = TRUE WHERE id = $1`, [id]);
};

const company = async (isin: string) => {
    const { rowCount } = await pool.query(`SELECT 1 FROM stocks WHERE isin = $1 AND mic <> 'METAL' AND ${VISIBLE}`, [isin]);
    if (!rowCount) throw new InvalidInput('This company does not exist.');
};

export const saveDividend = async (isin: string, body: unknown, replaces?: number) => {
    await company(isin);
    const values = cleanDividend(body);
    await inTransaction(async client => {
        if (replaces) await remove(client, 'dividends', replaces);
        await client.query(`INSERT INTO dividends (stock_isin, ex_date, pay_date, amount, origin) VALUES ($1, $2, $3, $4, 'user')`, [isin, ...values]);
    });
};

export const saveResult = async (isin: string, body: unknown, replaces?: number) => {
    await company(isin);
    const values = cleanResult(body);
    await inTransaction(async client => {
        if (replaces) await remove(client, 'results', replaces);
        const { rowCount } = await client.query('SELECT 1 FROM results WHERE stock_isin = $1 AND year = $2 AND NOT hidden', [isin, values[0]]);
        if (rowCount) throw new InvalidInput('The results of this year are already here. Change them instead.');
        await client.query(
            `INSERT INTO results (stock_isin, year, eps, published, origin) VALUES ($1, $2, $3, $4, 'user') ON CONFLICT (stock_isin, year)
             DO UPDATE SET eps = EXCLUDED.eps, currency = 'EUR', published = EXCLUDED.published, source = NULL, origin = 'user', hidden = FALSE`, [isin, ...values]);
    });
};

export const deleteReported = (table: 'dividends' | 'results', id: number) => remove(pool, table, id);
