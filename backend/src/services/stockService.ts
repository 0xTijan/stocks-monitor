import { VISIBLE } from "../config/country";
import { pool } from "../config/db";
import { inUnit, isMetal } from "./metals";

/** Without gold and silver, which are saved in the same table */
const STOCKS = `${VISIBLE} AND mic <> 'METAL'`;

export const fetchAllStocks = async () => {
    const { rows } = await pool.query(`SELECT * FROM stocks WHERE ${STOCKS} ORDER BY symbol`);
    return rows;
};

export const fetchAllStockIds = async () => {
    const { rows } = await pool.query(`SELECT isin FROM stocks WHERE ${STOCKS}`);
    return rows;
};

export const fetchStockById = async (stockId: string) => {
    const { rows } = await pool.query(`SELECT * FROM stocks WHERE isin = $1 AND ${VISIBLE}`, [stockId]);
    return isMetal(stockId) ? (await inUnit(rows))[0] : rows[0];
};

export const fetchStockPrices = async (stockId: string, from?: string, until?: string) => {
    const params: any[] = [stockId];
    let query = `SELECT * FROM daily_prices WHERE stock_isin = $1 AND stock_isin IN (SELECT isin FROM stocks WHERE ${VISIBLE})`;

    if (from) {
        params.push(from);
        query += ` AND date >= $${params.length}`;
    }
    if (until) {
        params.push(until);
        query += ` AND date <= $${params.length}`;
    }

    query += ' ORDER BY date ASC';
    const { rows } = await pool.query(query, params);
    return isMetal(stockId) ? inUnit(rows) : rows;
};

export const fetchAllPriceHistories = async (from?: string, until?: string) => {
    const params: any[] = [];
    let query = `SELECT * FROM daily_prices WHERE stock_isin IN (SELECT isin FROM stocks WHERE ${STOCKS})`;

    if (from) {
        params.push(from);
        query += ` AND date >= $${params.length}`;
    }
    if (until) {
        params.push(until);
        query += ` AND date <= $${params.length}`;
    }

    query += ' ORDER BY stock_isin, date ASC';
    const { rows } = await pool.query(query, params);

    // Group rows by stock_isin
    const grouped: Record<string, any[]> = {};
    for (const row of rows as any[]) {
        if (!grouped[row.stock_isin]) {
            grouped[row.stock_isin] = [];
        }
        grouped[row.stock_isin].push(row);
    }

    return grouped;
};
