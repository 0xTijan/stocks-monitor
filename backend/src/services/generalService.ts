import { VISIBLE } from "../config/country";
import { pool } from "../config/db";
import { fetchStockById, fetchStockPrices } from "./stockService";
import { fetchIndexById, fetchIndexPrices } from "./indexService";

const findSymbol = async (symbol: string): Promise<{ isin: string; type: 'stock' | 'index' }> => {
    const { rows } = await pool.query(
        `SELECT isin, 'stock' AS type FROM stocks WHERE symbol = $1 AND ${VISIBLE}
         UNION ALL
         SELECT isin, 'index' AS type FROM indexes WHERE symbol = $1 AND ${VISIBLE}`,
        [symbol]
    );
    if (rows.length === 0) throw new Error(`Symbol not found: ${symbol}`);
    return rows[0];
};

export const fetchSymbolIsin = async (symbol: string) => {
    const { isin } = await findSymbol(symbol);
    return { isin };
};

export const fetchSymbolInfo = async (symbol: string) => {
    const { isin, type } = await findSymbol(symbol);
    return type === 'stock' ? fetchStockById(isin) : fetchIndexById(isin);
};

export const fetchSymbolPrices = async (symbol: string, from?: string, until?: string) => {
    const { isin, type } = await findSymbol(symbol);
    return type === 'stock' ? fetchStockPrices(isin, from, until) : fetchIndexPrices(isin, from, until);
};
