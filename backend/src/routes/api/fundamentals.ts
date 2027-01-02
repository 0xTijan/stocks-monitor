import { Router } from 'express';
import { explainMistakes } from '../../helpers/input';
import { allAnnouncements } from '../../services/announcements';
import { companyNews } from '../../services/companyNews';
import { allCompanies, allFundamentals, deleteFix, fundamentalsOf, saveFix } from '../../services/fundamentals';
import { ownersOf } from '../../services/owners';

const router = Router();

router.get('/', async (_req, res) => { res.json(await allFundamentals()); });
router.get('/companies', async (_req, res) => { res.json(await allCompanies()); });
router.get('/announcements', async (req, res) => { res.json(await allAnnouncements(req.query.language === 'sl' ? 'sl' : 'en')); });  // ?language=sl
router.get('/:isin', async (req, res) => { res.json(await fundamentalsOf(req.params.isin)); });
router.get('/:isin/news', async (req, res) => {  // ?language=sl
    try {
        const news = await companyNews(req.params.isin, req.query.language === 'sl' ? 'sl' : 'en');
        if (news) res.json(news); else res.status(404).json({ error: 'This company does not exist.' });
    } catch {
        res.status(502).json({ error: 'The website of the exchange did not answer. Try again later.' });
    }
});
router.get('/:isin/owners', async (req, res) => { res.json(await ownersOf(req.params.isin, req.query.language === 'sl' ? 'sl' : 'en')); });  // ?language=sl, null when nothing is known
router.put('/:isin/:year/:name', async (req, res) => { await saveFix(req.params.isin, req.params.year, req.params.name, req.body?.value); res.sendStatus(204); });  // body: { value }
router.delete('/:isin/:year/:name', async (req, res) => { await deleteFix(req.params.isin, req.params.year, req.params.name); res.sendStatus(204); });
router.use(explainMistakes);

export default router;
