import axios from 'axios';
import { parse } from 'csv-parse/sync';
import { pool } from '../config/db';
import { needsCheck, toIsoDate } from '../helpers/dates';
import { fetchMetal, isMetal } from './metals';
import { IndexRecord, NEW_ISINS, saveIndexValues, saveStockPrices, StockRecord } from './priceStore';

const FIRST_DATE = '2015-01-01';
const PARALLEL = 4;
const TIMEOUT_MS = 30_000;

interface Instrument {
    isin: string;
    symbol: string;
    kind: 'stock' | 'index';
    web_id: string | null;
    synced_through: string | null;
    newest: string | null;
    checked_at: number | null;
    /** First trading day on the exchange */
    listed: string | null;
}

export interface SyncResult {
    updated: number;
    upToDate: number;
    failed: string[];
    /** See lastDownload */
    downloaded: number;
}

const fetchExchange = async (item: Instrument, from: string, till: string) => {
    const [host, mic] = item.isin.startsWith('HR') ? ['rest.zse.hr', 'XZAG'] : ['rest.ljse.si', 'XLJU'];
    const type = item.kind === 'stock' ? 'security-history' : 'index-history';
    const url = `https://${host}/web/Bvt9fe2peQ7pwpyYqODM/${type}/${mic}/${NEW_ISINS[item.isin] ?? item.isin}/${from}/${till}/json`;
    const { data } = await axios.get(url, { timeout: TIMEOUT_MS });
    if (!Array.isArray(data?.history)) throw new Error('unexpected response');
    return data.history;
};

const fetchVienna = async (item: Instrument, from: string, till: string): Promise<StockRecord[]> => {
    const usDate = (iso: string) => {
        const [y, m, d] = iso.split('-');
        return `${m}%2F${d}%2F${y}`;
    };
    const url = `https://www.wienerborse.at/en/stock-prime-market/${item.web_id}/historical-data/`
        + `?c48840%5BDOWNLOAD%5D=csv&c48840%5BDATETIME_TZ_END_RANGE%5D=${usDate(till)}`
        + `&c48840%5BDATETIME_TZ_START_RANGE%5D=${usDate(from)}`;
    const { data } = await axios.get<string>(url, { timeout: TIMEOUT_MS, responseType: 'text' });

    const rows: Record<string, string>[] = parse(data, {
        delimiter: ';', bom: true, trim: true, skip_empty_lines: true, relax_column_count: true,
        columns: (header: string[]) => header.map(h => h.trim() || false),
    });
    if (rows.length > 0 && !('Last Close' in rows[0])) throw new Error('unexpected response');

    const num = (v?: string) => {
        const n = parseFloat((v ?? '').replace(/[,%]/g, ''));
        return Number.isNaN(n) ? null : n;
    };
    return rows.filter(r => num(r['Last Close']) !== null).map(r => {
        const [m, d, y] = r['Date'].split('/');
        return {
            date: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
            trading_model_id: 'CT',
            open_price: num(r['Open']),
            high_price: num(r['High']),
            low_price: num(r['Low']),
            last_price: num(r['Last Close']),
            change_prev_close_percentage: num(r['Chg.%']),
            volume: num(r['Total Volume1']),
            turnover: num(r['Total Value1']),
            price_currency: 'EUR',
            turnover_currency: 'EUR',
        };
    });
};

const saveState = (isin: string, syncedThrough: string | null, checkedAt: number) =>
    pool.query(
        `INSERT INTO sync_state (isin, synced_through, checked_at) VALUES ($1, $2, $3)
         ON CONFLICT (isin) DO UPDATE SET synced_through = EXCLUDED.synced_through, checked_at = EXCLUDED.checked_at`,
        [isin, syncedThrough, checkedAt],
    );

/** The exchanges answer 400 when they have nothing for a range */
const isNothing = (err: unknown) => axios.isAxiosError(err) && err.response?.status === 400;

/**
 * Everything since FIRST_DATE for a stock or index without any saved prices. Asked year by year, because the
 * exchanges can refuse a long range, and not for the time before the listing, which they can refuse too. Returned together, so a broken download is started again from the beginning.
 */
const fetchEverything = async (item: Instrument, till: string) => {
    const all: (StockRecord | IndexRecord)[] = [];
    const first = item.listed && item.listed > FIRST_DATE && item.listed <= till ? item.listed : FIRST_DATE;
    for (let year = Number(first.slice(0, 4)); year <= Number(till.slice(0, 4)); year++) {
        const end = `${year}-12-31`;
        try {
            const start = `${year}-01-01`;
            all.push(...await fetchExchange(item, start > first ? start : first, end < till ? end : till));
        } catch (err) {
            if (!isNothing(err)) throw err; // not listed yet in that year
        }
    }
    if (all.length === 0) throw new Error('the exchange sent no prices');
    console.log(`  ${item.symbol}: downloaded ${all.length} days of prices`);
    return all;
};

const syncOne = async (item: Instrument) => {
    const now = new Date();
    const till = toIsoDate(now);
    // Start at the last synced day itself, because it may have been saved before the market closed.
    const from = item.synced_through ?? item.newest ?? FIRST_DATE;

    const fetchNew = () => (item.newest ? fetchExchange(item, from, till) : fetchEverything(item, till));

    try {
        if (item.kind === 'index') {
            await saveIndexValues(pool, item.isin, await fetchNew() as IndexRecord[]);
        } else {
            const records: StockRecord[] = isMetal(item.isin)
                ? await fetchMetal(item.isin, from)
                : item.isin.startsWith('AT')
                    ? await fetchVienna(item, from, till)
                    : await fetchNew() as StockRecord[];
            if (isMetal(item.isin) && !item.newest) {
                if (records.length === 0) throw new Error('no prices were sent');
                console.log(`  ${item.symbol}: downloaded ${records.length} days of prices`);
            }
            await saveStockPrices(pool, item.isin, records);
        }
    } catch (err) {
        // Nothing new: don't ask again until the next trading day, but keep the start date so nothing can be skipped.
        if (isNothing(err)) {
            await saveState(item.isin, item.synced_through ?? item.newest, now.getTime());
            return;
        }
        throw err;
    }
    await saveState(item.isin, till, now.getTime());
};

const loadInstruments = async (): Promise<Instrument[]> => {
    const { rows } = await pool.query(`
        SELECT s.isin, s.symbol, 'stock' AS kind, s.web_id, st.synced_through, st.checked_at, s.first_trading_date AS listed,
               (SELECT MAX(date) FROM daily_prices WHERE stock_isin = s.isin) AS newest
        FROM stocks s LEFT JOIN sync_state st ON st.isin = s.isin
        UNION ALL
        SELECT i.isin, i.symbol, 'index', NULL, st.synced_through, st.checked_at, NULL,
               (SELECT MAX(date) FROM index_values WHERE index_isin = i.isin)
        FROM indexes i LEFT JOIN sync_state st ON st.isin = i.isin`);
    return rows;
};

let downloaded = 0;
/** When the last download ended that brought something, in unix ms. 0 since the start. The website sees from it that the backend has new prices. */
export const lastDownload = () => downloaded;

const runSync = async (): Promise<SyncResult> => {
    const all = await loadInstruments();
    const now = new Date();
    const queue = all.filter(i => !i.newest || needsCheck(i.checked_at ?? 0, now));
    const result: SyncResult = { updated: 0, upToDate: all.length - queue.length, failed: [], downloaded };

    if (queue.length === 0) {
        console.log('Prices are already up to date, nothing to download.');
        return result;
    }

    console.log(`Downloading new prices for ${queue.length} stocks/indexes...`);
    const worker = async () => {
        for (let item = queue.shift(); item; item = queue.shift()) {
            try {
                await syncOne(item);
                result.updated++;
            } catch (err) {
                console.warn(`  ${item.symbol}: ${(err as Error).message}`);
                result.failed.push(item.symbol);
            }
        }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));

    if (result.updated > 0) downloaded = Date.now();
    result.downloaded = downloaded;
    console.log(`Download finished: ${result.updated} checked, ${result.failed.length} failed.`);
    if (result.failed.length > 0) {
        console.log('Saved data still works; failed ones are retried within an hour or on the next start.');
    }
    return result;
};

let running: Promise<SyncResult> | null = null;

/** Downloads only the prices that are missing locally. Calls made while a sync is running share it. */
export const syncPrices = () => {
    running ??= runSync().finally(() => { running = null; });
    return running;
};
