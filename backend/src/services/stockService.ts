import { VISIBLE } from "../config/country";
import { pool } from "../config/db";

export const fetchAllStocks = async () => {
    const { rows } = await pool.query(`SELECT * FROM stocks WHERE ${VISIBLE} ORDER BY symbol`);
    return rows;
};

export const fetchAllStockIds = async () => {
    const { rows } = await pool.query(`SELECT isin FROM stocks WHERE ${VISIBLE}`);
    return rows;
};

export const fetchStockById = async (stockId: string) => {
    const { rows } = await pool.query(`SELECT * FROM stocks WHERE isin = $1 AND ${VISIBLE}`, [stockId]);
    return rows[0];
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
    return rows;
};

export const fetchAllPriceHistories = async (from?: string, until?: string) => {
    const params: any[] = [];
    let query = `SELECT * FROM daily_prices WHERE stock_isin IN (SELECT isin FROM stocks WHERE ${VISIBLE})`;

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
