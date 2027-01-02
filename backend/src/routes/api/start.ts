import { Router } from 'express';
import { FOCUS } from '../../config/focus';

const router = Router();

router.get('/', (_req, res) => { res.json({ focus: FOCUS }); });

export default router;
