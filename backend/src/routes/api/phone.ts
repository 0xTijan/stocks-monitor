import path from 'path';
import { Router } from 'express';

interface Code { url: string; svg: string }
// The same file shows the code in the window of start.sh
const { phoneCodes }: { phoneCodes: () => Promise<{ home: Code | null; away: Code | null }> } =
    require(path.resolve(__dirname, '../../../../scripts/phone.js'));

const router = Router();

router.get('/', async (req, res) => { res.json(await phoneCodes()); });

export default router;
