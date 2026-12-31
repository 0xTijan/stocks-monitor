import axios from 'axios';
import { pool } from '../config/db';
import type { StockRecord } from './priceStore';

/**
 * Gold and silver in euros. They are saved like stocks, on an exchange of their own, so that charts, scripts and the
 * portfolio work with them. Saved prices are always for one troy ounce; the website can ask for grams.
 */
export const METAL_MIC = 'METAL';
/**
 * `fromHours`: the source's daily prices of silver follow a contract that is about to end and hardly trades. Its hourly
 * prices are of the real market, so days are made from them, as far back as they go.
 */
const METALS = [
    { isin: 'METALXAUEUR0', symbol: 'GOLD', name: 'Gold', future: 'GC=F', fromHours: false },
    { isin: 'METALXAGEUR0', symbol: 'SILVER', name: 'Silver', future: 'SI=F', fromHours: true },
];
export const isMetal = (isin: string) => isin.startsWith(METAL_MIC);

export type Unit = 'oz' | 'g';
export const UNITS: Unit[] = ['oz', 'g'];
const GRAMS_PER_OUNCE = 31.1034768;
const UNIT_KEY = 'metal-unit';

/** How many of the unit `to` are in one `from` */
export const unitsIn = (from: Unit, to: Unit) => (from === to ? 1 : from === 'oz' ? GRAMS_PER_OUNCE : 1 / GRAMS_PER_OUNCE);

/** The unit chosen in the settings of the website */
export const metalUnit = async (): Promise<Unit> => {
    const { rows } = await pool.query('SELECT value FROM user_data WHERE key = $1', [UNIT_KEY]);
    return rows[0]?.value === 'g' ? 'g' : 'oz';
};

export const saveMetalUnit = (unit: Unit) =>
    pool.query('INSERT INTO user_data (key, value) VALUES ($1, $2::jsonb) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
        [UNIT_KEY, JSON.stringify(unit)]);

const PRICES = ['open_price', 'high_price', 'low_price', 'last_price'];

/** Saved rows of a metal in the chosen unit */
export const inUnit = async <T extends Record<string, any>>(rows: T[]): Promise<T[]> => {
    const divisor = unitsIn('oz', await metalUnit());
    if (divisor === 1) return rows;
    const change = (row: T) => PRICES.filter(k => row[k] !== null && row[k] !== undefined).map(k => [k, (Number(row[k]) / divisor).toFixed(4)]);
    return rows.map(row => ({ ...row, ...Object.fromEntries(change(row)) }));
};

export const fetchMetals = async () => {
    const { rows } = await pool.query('SELECT * FROM stocks WHERE mic = $1 ORDER BY symbol', [METAL_MIC]);
    return { unit: await metalUnit(), metals: await inUnit(rows) };
};

export const seedMetals = async () => {
    for (const { isin, symbol, name } of METALS) {
        await pool.query(
            `INSERT INTO stocks (isin, mic, symbol, name, sector_name) VALUES ($1, $2, $3, $4, 'Precious metals') ON CONFLICT DO NOTHING`,
            [isin, METAL_MIC, symbol, name]);
    }
};

// ---- downloading

const HOSTS = ['query1.finance.yahoo.com', 'query2.finance.yahoo.com'];
const TIMEOUT_MS = 30_000;
const DAY = 86_400_000;

interface Day { date: string; open: number; high: number; low: number; close: number }

const HOURS_GO_BACK = 700 * DAY; // a little less than what the source allows

const download = async (symbol: string, from: string, interval: '1d' | '1h') => {
    const query = `period1=${Date.parse(from) / 1000}&period2=${Math.ceil(Date.now() / 1000)}&interval=${interval}`;
    let error: unknown;
    for (const host of HOSTS) {
        try {
            const { data } = await axios.get(`https://${host}/v8/finance/chart/${encodeURIComponent(symbol)}?${query}`,
                { timeout: TIMEOUT_MS, headers: { 'User-Agent': 'Mozilla/5.0 (compatible)' } });
            return data;
        } catch (err) {
            error = err;
        }
    }
    throw error;
};

/** Prices in dollars, or dollars for one euro, with the day they belong to */
const fetchPrices = async (symbol: string, from: string, interval: '1d' | '1h'): Promise<Day[]> => {
    const result = (await download(symbol, from, interval))?.chart?.result?.[0];
    const quote = result?.indicators?.quote?.[0];
    if (!result?.meta || !quote) throw new Error('unexpected response');
    // a day starts at midnight of the exchange, so its date must be read there; the trading day starts at 18:00 the evening before
    const local = new Intl.DateTimeFormat('en-CA', { timeZone: result.meta.exchangeTimezoneName, year: 'numeric', month: '2-digit', day: '2-digit' });
    const later = interval === '1h' ? DAY / 4 : 0;
    return (result.timestamp ?? []).flatMap((time: number, i: number) => {
        const [open, high, low, close] = [quote.open[i], quote.high[i], quote.low[i], quote.close[i]];
        const date = local.format(time * 1000 + later);
        // holes are null or 0, and today has only a close until the evening
        const usable = [open, high, low, close].every(v => typeof v === 'number' && v > 0) && ![0, 6].includes(new Date(date).getUTCDay());
        return usable ? [{ date, open, high, low, close }] : [];
    });
};

/** One entry for each date, in order */
const perDay = (prices: Day[]): Day[] => {
    const days = new Map<string, Day>();
    for (const p of prices) {
        const day = days.get(p.date);
        days.set(p.date, day ? { ...day, high: Math.max(day.high, p.high), low: Math.min(day.low, p.low), close: p.close } : p);
    }
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
};

const fetchDays = async (symbol: string, from: string) => perDay(await fetchPrices(symbol, from, '1d'));
/** Without the first day, which can be incomplete */
const fetchDaysFromHours = async (symbol: string, from: string) => perDay(await fetchPrices(symbol, from, '1h')).slice(1);

/** Prices in euros for one ounce: dollars of the exchange-traded future, at the euro rate of the same day */
export const fetchMetal = async (isin: string, from: string): Promise<StockRecord[]> => {
    const metal = METALS.find(m => m.isin === isin);
    if (!metal) throw new Error('unknown metal');
    // some days more, for the change since the day before and for days without a rate
    const early = new Date(Date.parse(from) - 10 * DAY).toISOString().slice(0, 10);
    const oldestHours = new Date(Date.now() - (metal.fromHours ? HOURS_GO_BACK : 10 * DAY)).toISOString().slice(0, 10);
    const [daily, hourly, rates] = await Promise.all([
        fetchDays(metal.future, early),
        fetchDaysFromHours(metal.future, early > oldestHours ? early : oldestHours),
        fetchDays('EURUSD=X', early),
    ]);
    const newest = daily.at(-1)?.date ?? '';
    const better = metal.fromHours ? hourly : hourly.filter(d => d.date > newest);
    const days = [...daily.filter(d => !better.length || d.date < better[0].date), ...better];
    const records: StockRecord[] = [];
    let at = -1;
    let before: number | null = null;
    for (const day of days) {
        while (at + 1 < rates.length && rates[at + 1].date <= day.date) at++;
        if (at < 0) continue;
        const rate = rates[at].close;
        const close = day.close / rate;
        if (day.date >= from) records.push({
            date: day.date,
            open_price: day.open / rate, high_price: day.high / rate, low_price: day.low / rate, last_price: close,
            change_prev_close_percentage: before === null ? null : (close / before - 1) * 100,
            price_currency: 'EUR',
        });
        before = close;
    }
    return records;
};
