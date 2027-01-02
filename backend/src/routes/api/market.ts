import { Router } from 'express';
import { lastDownload } from '../../services/syncPrices';
import { lastDay, marketOverview, tradingDays } from '../../services/marketService';

const router = Router();

router.get('/', async (req, res) => {
    res.json(await marketOverview());
});

router.get('/days', async (req, res) => {
    res.json({ days: await tradingDays(12), downloaded: lastDownload() });
});

router.get('/last-day', async (_req, res) => { res.json(await lastDay()); });

export default router;
