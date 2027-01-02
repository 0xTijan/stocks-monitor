import { Router } from 'express';
import { explainMistakes } from '../../helpers/input';
import { deleteFix, fundamentalsOf, saveFix } from '../../services/fundamentals';

const router = Router();

router.get('/:isin', async (req, res) => { res.json(await fundamentalsOf(req.params.isin)); });
router.put('/:isin/:year/:name', async (req, res) => { await saveFix(req.params.isin, req.params.year, req.params.name, req.body?.value); res.sendStatus(204); });  // body: { value }
router.delete('/:isin/:year/:name', async (req, res) => { await deleteFix(req.params.isin, req.params.year, req.params.name); res.sendStatus(204); });
router.use(explainMistakes);

export default router;
