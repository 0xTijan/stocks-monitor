import { Router } from 'express';
import {
    closeOn, createEntry, createPortfolio, deleteEntry, deletePortfolio, portfolioData, updateEntry, updatePortfolio,
} from '../../services/portfolioService';
import { explainMistakes } from '../../helpers/input';

const router = Router();

router.get('/', async (req, res) => { res.json(await portfolioData()); });
router.post('/', async (req, res) => { res.json(await createPortfolio(req.body)); });
router.get('/close/:symbol/:date', async (req, res) => { res.json(await closeOn(req.params.symbol, req.params.date)); });
router.post('/entries', async (req, res) => { res.json(await createEntry(req.body)); });
router.put('/entries/:id', async (req, res) => { await updateEntry(Number(req.params.id), req.body); res.sendStatus(204); });
router.delete('/entries/:id', async (req, res) => { await deleteEntry(Number(req.params.id)); res.sendStatus(204); });
router.put('/:id', async (req, res) => { await updatePortfolio(Number(req.params.id), req.body); res.sendStatus(204); });
router.delete('/:id', async (req, res) => { await deletePortfolio(Number(req.params.id)); res.sendStatus(204); });

router.use(explainMistakes);

export default router;
