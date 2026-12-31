import { Router } from 'express';
import { fetchMetals, saveMetalUnit, UNITS } from '../../services/metals';

const router = Router();

router.get('/', async (req, res) => { res.json(await fetchMetals()); });
router.put('/unit', async (req, res) => {        // body: { unit: 'oz' | 'g' }
    if (!UNITS.includes(req.body?.unit)) { res.sendStatus(400); return; }
    await saveMetalUnit(req.body.unit);
    res.sendStatus(204);
});

export default router;
