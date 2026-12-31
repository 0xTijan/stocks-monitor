import { Request, Response } from 'express';
import { syncPrices } from "../services/syncPrices";

export const updatePricesController = async (req: Request, res: Response) => {
    res.json(await syncPrices());
};
