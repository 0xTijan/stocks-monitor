import { VISIBLE } from "../config/country";
import { pool } from "../config/db";

export const fetchAllIndexes = async () => {
    const { rows } = await pool.query(`SELECT * FROM indexes WHERE ${VISIBLE} ORDER BY symbol`);
    return rows;
};

export const fetchAllIndexIds = async () => {
    const { rows } = await pool.query(`SELECT isin FROM indexes WHERE ${VISIBLE}`);
    return rows;
};

export const fetchIndexById = async (indexId: string) => {
    const { rows } = await pool.query(`SELECT * FROM indexes WHERE isin = $1 AND ${VISIBLE}`, [indexId]);
    return rows[0];
}

export const fetchIndexPrices = async (indexId: string, from?: string, until?: string) => {
    const params: any[] = [indexId];
    let query = `SELECT * FROM index_values WHERE index_isin = $1 AND index_isin IN (SELECT isin FROM indexes WHERE ${VISIBLE})`;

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
    let query = `SELECT * FROM index_values WHERE index_isin IN (SELECT isin FROM indexes WHERE ${VISIBLE})`;

    if (from) {
        params.push(from);
        query += ` AND date >= $${params.length}`;
    }
    if (until) {
        params.push(until);
        query += ` AND date <= $${params.length}`;
    }

    query += ' ORDER BY index_isin, date ASC';
    const { rows } = await pool.query(query, params);

    // Group rows by index_isin
    const grouped: Record<string, any[]> = {};
    for (const row of rows as any[]) {
        if (!grouped[row.index_isin]) {
            grouped[row.index_isin] = [];
        }
        grouped[row.index_isin].push(row);
    }

    return grouped;
};
