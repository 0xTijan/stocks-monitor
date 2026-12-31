import { VISIBLE } from '../config/country';
import { pool } from '../config/db';
import { isMetal, metalUnit, Unit, UNITS, unitsIn } from './metals';
import { HRK_PER_EUR, SPLITS } from './priceStore';

/** A mistake in what the user typed; the message is shown on the website */
export class InvalidInput extends Error {}

const INDEXES = ['SBITOP', 'SBITR', 'CBX', 'CBXTR'];
const TRADES = ['buy', 'sell'];
const OF_COMPANY = [...TRADES, 'dividend', 'split'];
const TYPES = [...OF_COMPANY, 'deposit', 'withdrawal', 'interest', 'fee'];

interface PriceRow { isin: string; date: string; close: number; mic?: string }
interface Series { dates: string[]; closes: number[] }

const OFFICIAL_HRK_PER_EUR = 7.5345;

/**
 * Saved prices of a few stocks are already divided because of a split, and kuna were converted with a rounded rate.
 * A portfolio needs the price that was paid.
 */
const paidPrice = ({ isin, date, close, mic }: PriceRow, unit: Unit) => {
    if (isMetal(isin)) return close / unitsIn('oz', unit);
    const split = SPLITS[isin];
    const kuna = mic === 'XZAG' && date < '2023-01-01' ? HRK_PER_EUR / OFFICIAL_HRK_PER_EUR : 1;
    return close * kuna * (split && date < split.firstDay ? split.factor : 1);
};

const toSeries = (rows: PriceRow[], from: string) => {
    const all: Record<string, Series> = {};
    for (const { isin, date, close } of rows) {
        const series = (all[isin] ??= { dates: [], closes: [] });
        // keep one price from before, for the days until the next one
        if (series.dates.length === 1 && series.dates[0] < from && date <= from) { series.dates = []; series.closes = []; }
        series.dates.push(date);
        series.closes.push(close);
    }
    return all;
};

/** Splits known to the app, and falls in one day to a third, a quarter, a fifth... (see marketService) */
const findSplits = (rows: PriceRow[]) => {
    const found = new Map<string, { isin: string; date: string; ratio: number }>();
    rows.forEach((row, i) => {
        const before = rows[i - 1];
        if (before?.isin !== row.isin || SPLITS[row.isin] || isMetal(row.isin)) return;
        const ratio = before.close / row.close;
        const whole = Math.round(ratio);
        if (ratio > 2.9 && Math.abs(ratio / whole - 1) < 0.03) found.set(`${row.isin} ${row.date}`, { isin: row.isin, date: row.date, ratio: whole });
    });
    for (const isin of new Set(rows.map(r => r.isin))) {
        const known = SPLITS[isin];
        if (known) found.set(isin, { isin, date: known.firstDay, ratio: known.shares ?? known.factor });
    }
    return [...found.values()];
};

/** Everything the website needs to calculate the portfolios */
export const portfolioData = async () => {
    const [unit, { rows: portfolios }, { rows: saved }, { rows: companies }] = await Promise.all([
        metalUnit(),
        pool.query('SELECT id, name, tracks_cash AS cash FROM portfolios ORDER BY id'),
        pool.query(
            `SELECT e.id, e.portfolio_id AS portfolio, e.type, e.date, s.symbol, e.shares::float8, e.price::float8,
                    e.amount::float8, e.fees::float8, e.note, e.unit
             FROM portfolio_entries e LEFT JOIN stocks s ON s.isin = e.stock_isin ORDER BY e.date, e.id`),
        pool.query(
            `SELECT isin, symbol, name, sector_name AS sector, mic, (${VISIBLE}) AS visible FROM stocks
             WHERE isin IN (SELECT stock_isin FROM portfolio_entries)`),
    ]);
    // a weight stays saved as it was typed; the website calculates in the unit of the settings
    const entries = saved.map(e => {
        const factor = e.unit ? unitsIn(e.unit, unit) : 1;
        return factor === 1 ? e : { ...e, shares: e.shares * factor, price: e.price / factor };
    });
    if (entries.length === 0) return { portfolios, entries, companies: [], prices: {}, indexes: {}, splits: [] };

    const from: string = entries[0].date;
    const [{ rows: prices }, { rows: values }] = await Promise.all([
        pool.query<PriceRow>(
            `SELECT stock_isin AS isin, date, last_price::float8 AS close FROM daily_prices
             WHERE last_price > 0 AND stock_isin IN (SELECT stock_isin FROM portfolio_entries) ORDER BY stock_isin, date`),
        pool.query<PriceRow>(
            `SELECT i.symbol AS isin, v.date, v.last_value::float8 AS close FROM index_values v JOIN indexes i ON i.isin = v.index_isin
             WHERE v.last_value > 0 AND i.symbol = ANY($1) AND ${VISIBLE} AND v.date > $2::date - 40 ORDER BY i.symbol, v.date`,
            [INDEXES, from]),
    ]);
    const symbolOf = new Map(companies.map(c => [c.isin, c.symbol]));
    const micOf = new Map(companies.map(c => [c.isin, c.mic]));
    const bySymbol = toSeries(prices.map(p => ({ ...p, isin: symbolOf.get(p.isin), close: paidPrice({ ...p, mic: micOf.get(p.isin) }, unit) })), from);
    return {
        portfolios, entries, prices: bySymbol, indexes: toSeries(values, from),
        companies: companies.map(({ isin, ...rest }) => rest),
        splits: findSplits(prices).map(({ isin, ...rest }) => ({ ...rest, symbol: symbolOf.get(isin) })),
    };
};

const isDate = (value: unknown): value is string =>
    typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

/** The price a share had at the end of a day, or of the last trading day before it */
export const closeOn = async (symbol: string, date: string) => {
    if (!isDate(date)) throw new InvalidInput('Choose a date.');
    const { rows: [row] } = await pool.query<PriceRow>(
        `SELECT s.isin, s.mic, p.date, p.last_price::float8 AS close FROM daily_prices p JOIN stocks s ON s.isin = p.stock_isin
         WHERE s.symbol = $1 AND p.last_price > 0 AND p.date <= $2 AND p.date > $2::date - 15 ORDER BY p.date DESC LIMIT 1`, [symbol, date]);
    return row ? { date: row.date, close: paidPrice(row, await metalUnit()) } : null;
};

const cleanPortfolio = (body: any) => {
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    if (!name || name.length > 60) throw new InvalidInput('Give the portfolio a name.');
    return [name, body.cash !== false];
};

export const createPortfolio = async (body: unknown) => {
    const { rows } = await pool.query('INSERT INTO portfolios (name, tracks_cash) VALUES ($1, $2) RETURNING id', cleanPortfolio(body));
    return rows[0];
};

export const updatePortfolio = async (id: number, body: unknown) => {
    await pool.query('UPDATE portfolios SET name = $1, tracks_cash = $2 WHERE id = $3', [...cleanPortfolio(body), id]);
};

export const deletePortfolio = async (id: number) => {
    await pool.query('DELETE FROM portfolios WHERE id = $1', [id]);
};

const COLUMNS = ['portfolio_id', 'type', 'date', 'stock_isin', 'shares', 'price', 'amount', 'fees', 'note', 'unit'];

const cleanEntry = async (body: any) => {
    const { portfolio, type, date, symbol, note } = body ?? {};
    const positive = (value: unknown, what: string) => {
        if (typeof value !== 'number' || !(value > 0) || value > 1e12) throw new InvalidInput(`Enter ${what}, more than 0.`);
        return value;
    };
    if (!TYPES.includes(type)) throw new InvalidInput('Choose what happened.');
    if (!isDate(date) || date < '1990-01-01') throw new InvalidInput('Choose a date.');
    // a day of room, because the date here can be behind the one in the browser
    if (Date.parse(date) > Date.now() + 86_400_000) throw new InvalidInput('The date is in the future.');
    const { rowCount } = await pool.query('SELECT 1 FROM portfolios WHERE id = $1', [Number.isInteger(portfolio) ? portfolio : 0]);
    if (!rowCount) throw new InvalidInput('Choose a portfolio.');

    let isin: string | null = null;
    if (OF_COMPANY.includes(type)) {
        const { rows } = await pool.query('SELECT isin FROM stocks WHERE symbol = $1', [String(symbol ?? '')]);
        // metals pay nothing and are never split
        if (!rows[0] || (isMetal(rows[0].isin) && !TRADES.includes(type))) throw new InvalidInput('Choose a company.');
        isin = rows[0].isin;
    }
    const isTrade = TRADES.includes(type);
    const fees = [...TRADES, 'dividend'].includes(type) ? body.fees ?? 0 : 0;
    if (typeof fees !== 'number' || !(fees >= 0) || fees > 1e12) throw new InvalidInput('Fees must be 0 or more.');
    const unit = isin && isMetal(isin) ? body.unit ?? await metalUnit() : null;
    if (unit !== null && !UNITS.includes(unit)) throw new InvalidInput('Choose ounces or grams.');
    return [
        portfolio, type, date, isin,
        isTrade ? positive(body.shares, 'the number of shares') : type === 'split' ? positive(body.shares, 'the new shares for each old one') : null,
        isTrade ? (type === 'buy' && body.price === 0 ? 0 : positive(body.price, 'the price of one share')) : null,
        isTrade || type === 'split' ? null : positive(body.amount, 'the amount'),
        fees,
        typeof note === 'string' ? note.trim().slice(0, 500) : '',
        unit,
    ];
};

export const createEntry = async (body: unknown) => {
    const values = await cleanEntry(body);
    const { rows } = await pool.query(
        `INSERT INTO portfolio_entries (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, values);
    return rows[0];
};

export const updateEntry = async (id: number, body: unknown) => {
    const values = await cleanEntry(body);
    const { rowCount } = await pool.query(
        `UPDATE portfolio_entries SET ${COLUMNS.map((c, i) => `${c} = $${i + 1}`).join(', ')} WHERE id = $${COLUMNS.length + 1}`, [...values, id]);
    if (!rowCount) throw new InvalidInput('This entry no longer exists.');
};

export const deleteEntry = async (id: number) => {
    await pool.query('DELETE FROM portfolio_entries WHERE id = $1', [id]);
};
