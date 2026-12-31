import { Request, Response } from 'express';
import { fetchAllIndexes } from "../services/indexService";
import { fetchMetals } from "../services/metals";
import { fetchAllStocks } from "../services/stockService";
import { syncPrices } from "../services/syncPrices";

export const updatePricesController = async (req: Request, res: Response) => {
    const result = await syncPrices();
    // the website hears only about what it shows
    const visible = new Set([...await fetchAllStocks(), ...await fetchAllIndexes(), ...(await fetchMetals()).metals].map(i => i.symbol));
    res.json({ ...result, failed: result.failed.filter(symbol => visible.has(symbol)) });
};
