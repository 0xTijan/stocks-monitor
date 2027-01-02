// The numbers of yearly reports: revenue, profit, debt and so on, and the whole statements they come from
import type { PoolClient } from 'pg';
import { VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { Kind, kindOf, MAIN, Main, MainNumbers, mainNumbers } from '../helpers/fundamentals';
import { InvalidInput } from '../helpers/input';
import { Part, Statements } from '../helpers/statements';
import { Db, HRK_PER_EUR } from './priceStore';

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

/** One company, the newest year first. Everything is in euros. */
export const fundamentalsOf = async (isin: string) => {
    const where = `stock_isin = $1 AND stock_isin IN (SELECT isin FROM stocks WHERE ${VISIBLE})`;
    const [{ rows }, { rows: fixes }] = await Promise.all([
        pool.query<YearNumbers>(`SELECT year, kind, currency, published, source, main, lines FROM fundamentals WHERE ${where} ORDER BY year DESC`, [isin]),
        pool.query<{ year: number; name: Main; value: number }>(`SELECT year, name, value::float8 FROM fundamental_fixes WHERE ${where}`, [isin]),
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
    return { years: [...years.values()].sort((a, b) => b.year - a.year) };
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
