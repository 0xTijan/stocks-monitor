import { Router } from 'express';
import { BRANDING } from '../../config/branding';

const router = Router();

router.get('/', (req, res) => { res.json({ name: BRANDING }); });

export default router;
