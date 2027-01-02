import { Router } from 'express';
import { newsSources, readNews } from '../../services/news';

const router = Router();
const MOST = 200;

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
const list = (value: unknown) => text(value)?.split(',').filter(Boolean);

router.get('/', async (req, res) => {
    const { query } = req;
    const topic = text(query.topic);
    const after = text(query.after);
    if (after && !/^\d{4}-\d\d-\d\dT[\d:.]+Z\|\w+$/.test(after)) { res.status(400).json({ error: 'This is not a place in the list' }); return; }
    res.json(await readNews({
        language: query.language === 'sl' ? 'sl' : 'en',
        topic: topic === 'companies' || topic === 'economy' ? topic : undefined,
        isins: list(query.isins), sources: list(query.sources), search: text(query.search)?.slice(0, 100), after,
        limit: Math.min(MOST, Math.max(1, Math.trunc(Number(query.limit)) || 50)),
    }));
});
router.get('/sources', async (_req, res) => { res.json(await newsSources()); });

export default router;
