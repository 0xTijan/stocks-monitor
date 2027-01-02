import fs from 'fs/promises';
import path from 'path';
import { Client, escapeIdentifier } from 'pg';
import type { PoolClient } from 'pg';
import { DB_NAME, DB_SERVER, pool } from '../config/db';
import { inTransaction } from '../helpers/transaction';
import { seedMetals } from './metals';
import { importFundamentals } from './fundamentals';
import { importReported } from './reported';
import { NEW_ISINS, saveIndexValues, saveStockPrices, SPLITS } from './priceStore';

const ROOT = path.resolve(__dirname, '../../..');
const SCRIPTS = path.join(ROOT, 'scripts');

const readJson = async (...parts: string[]) =>
    JSON.parse(await fs.readFile(path.join(SCRIPTS, ...parts), 'utf-8'));

const jsonFiles = async (dir: string) =>
    (await fs.readdir(path.join(SCRIPTS, dir))).filter(f => f.endsWith('.json'));

const createDatabase = async () => {
    const client = new Client({ ...DB_SERVER, database: 'postgres' });
    await client.connect();
    try {
        const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
        if (!rowCount) {
            console.log(`Creating database ${DB_NAME}`);
            await client.query(`CREATE DATABASE ${escapeIdentifier(DB_NAME)}`);
        }
    } finally {
        await client.end();
    }
};

const createTables = async () => {
    await pool.query(await fs.readFile(path.join(ROOT, 'sql', 'schema.sql'), 'utf-8'));
};

const existingIsins = async (table: 'stocks' | 'indexes') => {
    const { rows } = await pool.query(`SELECT isin FROM ${table}`);
    return new Set(rows.map(r => r.isin as string));
};

const insert = (client: PoolClient, table: string, row: Record<string, unknown>) => {
    const columns = Object.keys(row);
    return client.query(
        `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
        Object.values(row),
    );
};

const newestDate = (history: { date: string }[]) =>
    history.reduce<string | null>((max, r) => (max === null || r.date > max ? r.date : max), null);

const markSeeded = (client: PoolClient, isin: string, history: { date: string }[]) =>
    client.query(
        'INSERT INTO sync_state (isin, synced_through) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [isin, newestDate(history)],
    );

const seedStocks = async () => {
    const existing = await existingIsins('stocks');
    for (const file of await jsonFiles('data_stocks')) {
        const { isin, mic, symbol, history } = await readJson('data_stocks', file);
        if (existing.has(isin)) continue;
        const meta = await readJson('metadata_stocks', file);

        console.log(`Importing ${symbol} (${history.length} prices)`);
        await inTransaction(async client => {
            await insert(client, 'stocks', {
                isin, mic, symbol,
                name: meta.name,
                nace: meta.nace,
                sector_id: meta.sectorId,
                sector_name: meta.sectorName,
                first_trading_date: meta.firstDay,
                quantity: meta.quantity,
                description: meta.description,
                logo_url: meta.logo,
                website_url: meta.url,
                web_id: meta.webId,
                corrected_split: SPLITS[isin]?.firstDay ?? null,
            });
            await saveStockPrices(client, isin, history);
            await markSeeded(client, isin, history);
        });
    }
};

/** These had corrected prices before splits were remembered, but not the number of traded shares. */
const ONLY_VOLUME = ['SI0031110453', 'SI0031103805', 'SI0031102153'];

/** Corrects prices that were saved before the app knew about a split. */
const correctSplits = async () => {
    const { rows } = await pool.query('SELECT isin, symbol, corrected_split FROM stocks WHERE isin = ANY($1)', [Object.keys(SPLITS)]);
    for (const { isin, symbol, corrected_split } of rows) {
        const { firstDay, factor, shares = factor } = SPLITS[isin];
        if (corrected_split === firstDay) continue;
        console.log(`Correcting ${symbol} for its share split on ${firstDay}`);
        await inTransaction(async client => {
            await client.query(
                `UPDATE daily_prices SET volume = volume * $3::numeric, open_price = open_price / $4::numeric, high_price = high_price / $4::numeric,
                 low_price = low_price / $4::numeric, last_price = last_price / $4::numeric, vwap_price = vwap_price / $4::numeric
                 WHERE stock_isin = $1 AND date < $2`,
                [isin, firstDay, shares, ONLY_VOLUME.includes(isin) ? 1 : factor],
            );
            // the saved cents are too rough for a large factor, so the original prices are used where they exist
            const file = path.join(SCRIPTS, 'data_stocks', `${symbol}.json`);
            const { history } = JSON.parse(await fs.readFile(file, 'utf-8').catch(() => '{"history":[]}'));
            await saveStockPrices(client, isin, history.filter((r: { date: string }) => r.date < firstDay));
            await client.query('UPDATE stocks SET corrected_split = $2 WHERE isin = $1', [isin, firstDay]);
            if (NEW_ISINS[isin]) {
                await client.query('UPDATE stocks SET quantity = quantity * $2 WHERE isin = $1', [isin, shares]);
                // days that were asked for under the old ISIN brought nothing, so they are downloaded again
                await client.query('UPDATE sync_state SET synced_through = NULL, checked_at = 0 WHERE isin = $1', [isin]);
            }
        });
    }
};

const seedIndexes = async () => {
    const existing = await existingIsins('indexes');
    const stocks = await existingIsins('stocks');
    for (const file of await jsonFiles('data_indexes')) {
        const { isin, mic, symbol, name = null, history } = await readJson('data_indexes', file);
        if (existing.has(isin)) continue;
        const { composition } = await readJson('metadata_indexes', file);

        console.log(`Importing ${symbol} (${history.length} values)`);
        await inTransaction(async client => {
            await insert(client, 'indexes', { isin, mic, symbol, name });
            const members = composition
                .filter((m: any) => stocks.has(m.isin))
                .map((m: any) => [isin, m.isin, parseFloat(m.weight)]);
            for (const [index_isin, stock_isin, weight] of members) {
                await insert(client, 'index_members', { index_isin, stock_isin, weight });
            }
            await saveIndexValues(client, isin, history);
            await markSeeded(client, isin, history);
        });
    }
};

/** Creates the database if needed and imports any stock/index from /scripts that is not in it yet. */
export const initDatabase = async () => {
    await createDatabase();
    await createTables();
    await seedStocks();
    await correctSplits();
    await seedIndexes();
    await seedMetals();
    const reported = await readJson('reported.json');
    await inTransaction(client => importReported(client, reported));
    const fundamentals = await readJson('fundamentals.json');
    await inTransaction(client => importFundamentals(client, fundamentals));
};
