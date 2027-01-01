import type { Pool, PoolClient } from 'pg';

export type Db = Pool | PoolClient;

type Num = string | number | null | undefined;

export interface StockRecord {
    date: string;
    trading_model_id?: string | null;
    open_price?: Num;
    high_price?: Num;
    low_price?: Num;
    last_price?: Num;
    vwap_price?: Num;
    change_prev_close_percentage?: Num;
    num_trades?: Num;
    volume?: Num;
    turnover?: Num;
    price_currency?: string | null;
    turnover_currency?: string | null;
}

export interface IndexRecord {
    date: string;
    open_value?: Num;
    high_value?: Num;
    low_value?: Num;
    last_value?: Num;
    change_prev_close_percentage?: Num;
    turnover?: Num;
}

export const HRK_PER_EUR = 7.5;

// Prices before `firstDay` (first trading day after the split) are divided by `factor`.
// `shares` is how many new shares an owner got for each old one, if that is not the factor.
// When a split is added here, prices that are already saved are corrected at the next start (see initDatabase).
export const SPLITS: Record<string, { firstDay: string; factor: number; shares?: number }> = {
    SI0031110453: { firstDay: '2025-06-02', factor: 70.5, shares: 78 },
    SI0031103805: { firstDay: '2022-08-16', factor: 10, shares: 10 },
    SI0031102153: { firstDay: '2022-11-01', factor: 19.6, shares: 20 },
    HRATGRRA0003: { firstDay: '2022-07-19', factor: 4 },
    HRPLAGRA0003: { firstDay: '2018-01-09', factor: 4 },
    HRMRULRA0009: { firstDay: '2025-09-10', factor: 10 },
    HRKOEIRA0009: { firstDay: '2026-12-30', factor: 10 },
    // old shares were merged: 100 into 1, and 50 into 1
    HRDLKVRA0006: { firstDay: '2021-07-27', factor: 1 / 100 },
    HRDDJHRA0007: { firstDay: '2022-07-14', factor: 1 / 50 },
};

/**
 * Shares can get a new ISIN with a split, and the exchange then has no new prices under the old one. It has all prices
 * under the new one. The app keeps the old one in its database, so that portfolios and watchlists stay as they are.
 */
export const NEW_ISINS: Record<string, string> = {
    HRMRULRA0009: 'HRMRULRB0008',
    HRKOEIRA0009: 'HRKOEIRB0008',
};

const STOCK_COLUMNS = [
    'trading_model_id', 'open_price', 'high_price', 'low_price', 'last_price', 'vwap_price',
    'change_prev_close_percentage', 'num_trades', 'volume', 'turnover', 'price_currency', 'turnover_currency',
] as const;

const INDEX_COLUMNS = [
    'open_value', 'high_value', 'low_value', 'last_value', 'change_prev_close_percentage', 'turnover',
] as const;

/** Converts kuna to euro and adjusts for stock splits. */
const adjust = (isin: string, r: StockRecord): StockRecord => {
    const split = SPLITS[isin] && r.date < SPLITS[isin].firstDay ? SPLITS[isin] : null;
    const isHrk = r.price_currency === 'HRK';
    const divisor = (isHrk ? HRK_PER_EUR : 1) * (split?.factor ?? 1);
    if (divisor === 1) return r;

    const div = (v: Num) => (v === null || v === undefined || v === '' ? null : Number(v) / divisor);
    return {
        ...r,
        open_price: div(r.open_price),
        high_price: div(r.high_price),
        low_price: div(r.low_price),
        last_price: div(r.last_price),
        vwap_price: div(r.vwap_price),
        volume: split && r.volume != null ? Number(r.volume) * (split.shares ?? split.factor) : r.volume,
        price_currency: isHrk ? 'EUR' : r.price_currency,
    };
};

const isOffExchange = (r: { trading_model_id?: string | null }) => r.trading_model_id === 'BLOCK' || r.trading_model_id === 'OTC';

/** The exchanges list block/OTC trades as extra rows for a day; keep the regular row when there is one. */
const onePerDay = <T extends { date: string; trading_model_id?: string | null }>(records: T[]) => {
    const byDate = new Map<string, T>();
    for (const r of records) {
        const current = byDate.get(r.date);
        if (!current || (isOffExchange(current) && !isOffExchange(r))) byDate.set(r.date, r);
    }
    return [...byDate.values()];
};

const upsert = async (
    db: Db, table: string, isinColumn: string, columns: readonly string[], isin: string, records: object[],
) => {
    const all = [isinColumn, 'date', ...columns].join(', ');
    await db.query(
        `INSERT INTO ${table} (${all})
         SELECT ${all} FROM jsonb_populate_recordset(NULL::${table}, $1::jsonb)
         ON CONFLICT (${isinColumn}, date) DO UPDATE SET ${columns.map(c => `${c} = EXCLUDED.${c}`).join(', ')}`,
        [JSON.stringify(records.map(r => ({ ...r, [isinColumn]: isin })))],
    );
};

/** Saves prices and refreshes the latest price shown in the stocks table. */
export const saveStockPrices = async (db: Db, isin: string, records: StockRecord[]) => {
    const rows = onePerDay(records).map(r => adjust(isin, r));
    if (rows.length === 0) return;
    await upsert(db, 'daily_prices', 'stock_isin', STOCK_COLUMNS, isin, rows);
    await db.query(
        `UPDATE stocks SET last_price = p.last_price, change_prev_close_percentage = p.change_prev_close_percentage
         FROM (SELECT * FROM daily_prices WHERE stock_isin = $1 ORDER BY date DESC LIMIT 1) p
         WHERE isin = $1`,
        [isin],
    );
};

export const saveIndexValues = async (db: Db, isin: string, records: IndexRecord[]) => {
    if (records.length === 0) return;
    await upsert(db, 'index_values', 'index_isin', INDEX_COLUMNS, isin, onePerDay(records));
    await db.query(
        `UPDATE indexes SET last_value = v.last_value, change_prev_close_percentage = v.change_prev_close_percentage
         FROM (SELECT * FROM index_values WHERE index_isin = $1 ORDER BY date DESC LIMIT 1) v
         WHERE isin = $1`,
        [isin],
    );
};
