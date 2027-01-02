import { Request, Response } from 'express';
import { fetchSymbolIsin, fetchSymbolInfo, fetchSymbolPrices} from '../services/generalService';

export const getSymbolInfo = async (req: Request<{ symbol: string }>, res: Response) => {
    const { symbol } = req.params;
    const index = await fetchSymbolInfo(symbol);
    res.json(index);
};

export const getSymbolIsin = async (req: Request<{ symbol: string }>, res: Response) => {
    const { symbol } = req.params;
    const index = await fetchSymbolIsin(symbol);
    res.json(index);
};

export const getSymbolPrices = async (req: Request<{ symbol: string }>, res: Response) => {
    const { symbol } = req.params;
    const { from, until } = req.query;
    const prices = await fetchSymbolPrices(symbol, from as string, until as string);
    res.json(prices);
};

/** Only the days and the last prices, for a simple line */
export const getSymbolCloses = async (req: Request<{ symbol: string }>, res: Response) => {
    const prices: { date: string; last_price?: string | number | null; last_value?: string | number | null }[] = await fetchSymbolPrices(req.params.symbol);
    res.json(prices.map(p => [p.date, Number(p.last_price ?? p.last_value)] as const).filter(([, v]) => v > 0).sort(([a], [b]) => (a < b ? -1 : 1)));
};

export const getSymbolAll = async (req: Request<{ symbol: string }>, res: Response) => {
    const { symbol } = req.params;
    const { from, until } = req.query;
    const prices = await fetchSymbolPrices(symbol, from as string, until as string);
    const info = await fetchSymbolInfo(symbol);
    const type = 'quantity' in info ? 'Stock' : 'Index';
    res.json({type: type, prices, info});
};