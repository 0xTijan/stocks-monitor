import { Router } from 'express';
import { explainMistakes } from '../../helpers/input';
import { allReported, deleteReported, reportedOf, saveDividend, saveResult } from '../../services/reported';

const router = Router();

// anything else in the place of an id would be a mistake in the website
router.param('id', (req, res, next, id) => { if (/^\d{1,9}$/.test(id)) next(); else res.sendStatus(404); });
router.get('/', async (req, res) => { res.json(await allReported()); });
router.get('/:isin', async (req, res) => { res.json(await reportedOf(req.params.isin)); });
router.post('/:isin/dividends', async (req, res) => { await saveDividend(req.params.isin, req.body); res.sendStatus(204); });
router.put('/:isin/dividends/:id', async (req, res) => { await saveDividend(req.params.isin, req.body, Number(req.params.id)); res.sendStatus(204); });
router.delete('/:isin/dividends/:id', async (req, res) => { await deleteReported('dividends', Number(req.params.id)); res.sendStatus(204); });
router.post('/:isin/results', async (req, res) => { await saveResult(req.params.isin, req.body); res.sendStatus(204); });
router.put('/:isin/results/:id', async (req, res) => { await saveResult(req.params.isin, req.body, Number(req.params.id)); res.sendStatus(204); });
router.delete('/:isin/results/:id', async (req, res) => { await deleteReported('results', Number(req.params.id)); res.sendStatus(204); });
router.use(explainMistakes);

export default router;
