// The numbers of yearly reports: revenue, profit, debt and so on, and the whole statements they come from
import type { PoolClient } from 'pg';
import { VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { Kind, kindOf, MAIN, Main, MainNumbers, mainNumbers } from '../helpers/fundamentals';
import { InvalidInput } from '../helpers/input';
import { Part, Statements } from '../helpers/statements';
import { Db, HRK_PER_EUR } from './priceStore';
import { reportedOf } from './reported';

export interface SavedLine { part: Part; name: string; label: string; depth: number; value: number }
export interface YearNumbers { year: number; kind: Kind; currency: string; published: string; source: string | null; main: MainNumbers; lines: SavedLine[] }

/** scripts/fundamentals.json, by symbol. Names of lines stand only once, because every year has the same ones: [part, name, depth, value] */
export type FundamentalsFile = Record<string, {
    isin: string; labels: Record<string, string>;
    years: (Omit<YearNumbers, 'lines'> & { lines: [Part, string, number, number][] })[];
}>;

/** What is saved of the statements of one report */
export const yearOf = (s: Statements, published: string, source: string | null): YearNumbers => {
    const kind = kindOf(s.numbers);
    // some reports repeat a line (the profit again above the other income) or start deeper than others
    const lines = [...new Map([...s.lines].reverse().map(l => [`${l.part} ${l.name}`, l])).values()].reverse();
    const top = (part: Part) => Math.min(...lines.filter(l => l.part === part).map(l => l.depth));
    return {
        year: s.year, kind, currency: s.currency, published, source, main: mainNumbers(s, kind),
        lines: lines.flatMap(({ values: [value], ...line }) => (value === null ? [] : [{ ...line, depth: line.depth - top(line.part), value }])),
    };
};

export const saveYear = async (db: Db, isin: string, y: YearNumbers, origin: 'list' | 'web') => {
    // the list was checked, so it goes before what the app read by itself
    const { rowCount } = await db.query(
        `INSERT INTO fundamentals (stock_isin, year, kind, currency, published, source, main, lines, origin) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (stock_isin, year) ${origin === 'web' ? 'DO NOTHING' : `DO UPDATE SET kind = EXCLUDED.kind, currency = EXCLUDED.currency, published = EXCLUDED.published,
             source = EXCLUDED.source, main = EXCLUDED.main, lines = EXCLUDED.lines, origin = EXCLUDED.origin`}`,
        [isin, y.year, y.kind, y.currency, y.published, y.source, JSON.stringify(y.main), JSON.stringify(y.lines), origin]);
    return rowCount === 1;
};

/** Brings the database in line with the list that comes with the app */
export const importFundamentals = async (client: PoolClient, file: FundamentalsFile) => {
    const { rows } = await client.query('SELECT isin FROM stocks');
    const known = new Set(rows.map(r => r.isin));
    await client.query(`DELETE FROM fundamentals WHERE origin = 'list'`);
    for (const { isin, labels, years } of Object.values(file)) {
        if (!known.has(isin)) continue;
        for (const y of years) {
            await saveYear(client, isin, { ...y, lines: y.lines.map(([part, name, depth, value]) => ({ part, name, label: labels[name] ?? name, depth, value })) }, 'list');
        }
    }
};

/**
 * How many shares the owners really had at the end of a year, in shares of today: without those that the company itself owns.
 * No report says it in a way that can be read, but the profit and the profit for one share do. Of an older year without them
 * nobody knows whether there were as many shares as today, so there is no answer.
 */
const sharesOf = (profit: number | undefined, eps: number | undefined, today: number, newest: boolean) => {
    const part = profit && eps ? profit / eps / today : null;
    const unsure = 0.01 + (eps ? 0.006 / Math.abs(eps) : 0); // the profit for one share is rounded to a cent
    if (part !== null && Math.abs(part - 1) <= unsure) return today;
    // of a year in which new shares were sold, the report has an average
    if (newest) return part !== null && part > 0.85 && part < 1 ? Math.round(part * today) : today;
    return part !== null && part > 0.1 && part < 1.5 ? Math.round(part * today) : null;
};

/** One company, the newest year first. Everything is in euros, and prices and shares are those of today's shares. */
export const fundamentalsOf = async (isin: string) => {
    const where = `stock_isin = $1 AND stock_isin IN (SELECT isin FROM stocks WHERE ${VISIBLE})`;
    const [{ rows }, { rows: fixes }, { rows: prices }, { rows: [stock] }, { results }] = await Promise.all([
        pool.query<YearNumbers>(`SELECT year, kind, currency, published, source, main, lines FROM fundamentals WHERE ${where} ORDER BY year DESC`, [isin]),
        pool.query<{ year: number; name: Main; value: number }>(`SELECT year, name, value::float8 FROM fundamental_fixes WHERE ${where}`, [isin]),
        pool.query<{ year: number; close: number }>(
            `SELECT DISTINCT ON (EXTRACT(YEAR FROM date)) EXTRACT(YEAR FROM date)::int AS year, last_price::float8 AS close FROM daily_prices
             WHERE ${where} AND last_price > 0 ORDER BY EXTRACT(YEAR FROM date), date DESC`, [isin]),
        pool.query<{ shares: number | null }>(`SELECT quantity::float8 AS shares FROM stocks WHERE isin = $1 AND ${VISIBLE}`, [isin]),
        reportedOf(isin),
    ]);
    const years = new Map(rows.map(r => {
        const rate = r.currency === 'HRK' ? HRK_PER_EUR : 1;
        const main = Object.fromEntries(Object.entries(r.main).map(([name, v]) => [name, v / rate])) as MainNumbers;
        return [r.year, { ...r, main, lines: r.lines.map(l => ({ ...l, value: /PerShare$/.test(l.name) || rate === 1 ? l.value / rate : Math.round(l.value / rate) })), typed: [] as Main[] }];
    }));
    for (const { year, name, value } of fixes) {
        const y = years.get(year);
        if (y) { y.main[name] = value; y.typed.push(name); }
        else years.set(year, { year, kind: rows[0]?.kind ?? 'company', currency: 'EUR', published: null as never, source: null, main: { [name]: value }, lines: [], typed: [name] });
    }
    const all = [...years.values()].sort((a, b) => b.year - a.year);
    const thisYear = new Date().getFullYear();
    return {
        /** The last price of every year that is over, also of those without a report */
        closes: Object.fromEntries(prices.filter(p => p.year < thisYear).map(p => [p.year, p.close])),
        years: all.map((y, i) => {
            // the numbers of a year that only the next report repeats can differ from the profit for one share of that time
            const repeated = y.source !== null && all[i - 1]?.source === y.source;
            const eps = results.find(r => r.year === y.year)?.now;
            return {
                ...y,
                shares: stock?.shares ? (repeated && eps !== undefined ? stock.shares : sharesOf(y.main.owners_profit, eps, stock.shares, i === 0)) : null,
            };
        }),
    };
};

const place = async (isin: string, year: string, name: string): Promise<[string, number, string]> => {
    const y = Number(year);
    if (!Number.isInteger(y) || y < 1990 || y > new Date().getFullYear()) throw new InvalidInput('Enter the year of the results.');
    if (!(MAIN as readonly string[]).includes(name)) throw new InvalidInput('This number does not exist.');
    const { rowCount } = await pool.query(`SELECT 1 FROM stocks WHERE isin = $1 AND mic <> 'METAL' AND ${VISIBLE}`, [isin]);
    if (!rowCount) throw new InvalidInput('This company does not exist.');
    return [isin, y, name];
};

/** A number typed in by the user, in euros */
export const saveFix = async (isin: string, year: string, name: string, value: unknown) => {
    if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1e13) throw new InvalidInput('Enter an amount in euros.');
    await pool.query(
        `INSERT INTO fundamental_fixes (stock_isin, year, name, value) VALUES ($1, $2, $3, $4)
         ON CONFLICT (stock_isin, year, name) DO UPDATE SET value = EXCLUDED.value`, [...await place(isin, year, name), value]);
};
/** Brings back the number from the report */
export const deleteFix = async (isin: string, year: string, name: string) => {
    await pool.query('DELETE FROM fundamental_fixes WHERE stock_isin = $1 AND year = $2 AND name = $3', await place(isin, year, name));
};
