import { Router } from 'express';
import { marketOverview } from '../../services/marketService';

const router = Router();

router.get('/', async (req, res) => {
    res.json(await marketOverview());
});

export default router;
