import { Router } from 'express';
import { getLogo, listLogos } from '../../services/logoService';

const router = Router();

router.get('/', async (req, res) => {
    res.json(await listLogos());
});

router.get('/:isin', async (req, res) => {
    const logo = await getLogo(req.params.isin);
    if (!logo) {
        res.sendStatus(404);
        return;
    }
    res.set({
        'Content-Type': logo.type,
        'Cache-Control': 'max-age=604800',
        // These files come from other websites: show them, never run anything inside them
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
    });
    res.send(logo.image);
});

export default router;
