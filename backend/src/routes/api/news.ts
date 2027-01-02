import { Router } from 'express';
import { explainMistakes, InvalidInput } from '../../helpers/input';
import { markNews, newsOverview, readNews, readTitles, syncNews } from '../../services/news';

const router = Router();
const MOST = 200;

const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
const list = (value: unknown) => text(value)?.split(',').filter(Boolean);
const moment = (value: unknown) => {
    const given = text(value);
    if (given && !/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(given)) throw new InvalidInput('This is not a time');
    return given;
};
const languageOf = (value: unknown) => (value === 'sl' ? 'sl' : 'en');

router.get('/', async (req, res) => {
    const { query } = req;
    const topic = text(query.topic);
    const after = text(query.after);
    if (after && !/^\d{4}-\d\d-\d\dT[\d:.]+Z\|\w+$/.test(after)) throw new InvalidInput('This is not a place in the list');
    res.json(await readNews({
        language: languageOf(query.language),
        topic: topic === 'companies' || topic === 'economy' ? topic : undefined,
        isins: list(query.isins), sources: list(query.sources), search: text(query.search)?.slice(0, 100), after,
        from: moment(query.from), until: moment(query.until), since: moment(query.since), onlyNew: query.new === '1', onlySaved: query.saved === '1',
        limit: Math.min(MOST, Math.max(1, Math.trunc(Number(query.limit)) || 50)),
    }));
});
router.get('/overview', async (req, res) => { res.json(await newsOverview(languageOf(req.query.language), moment(req.query.since))); });
router.get('/titles/:isin', async (req, res) => { res.json(await readTitles(languageOf(req.query.language), req.params.isin)); });
router.post('/check', async (_req, res) => { await syncNews(); res.sendStatus(204); });
router.put('/marks/:id', async (req, res) => {
    const { saved, opened } = req.body ?? {};
    const isChoice = (v: unknown) => v === undefined || typeof v === 'boolean';
    if (!/^(a\d{1,18}|e[A-Z\d]{12}(sl|en)\d{1,9})$/.test(req.params.id) || !isChoice(saved) || !isChoice(opened)) throw new InvalidInput('This is not a news item');
    await markNews(req.params.id, { saved, opened });
    res.sendStatus(204);
});
router.use(explainMistakes);

export default router;
