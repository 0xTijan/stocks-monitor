import { Router } from 'express';
import { deleteUserData, getUserData, putUserData } from '../../controllers/userDataController';

const router = Router();

router.get('/', getUserData);
router.put('/:key', putUserData);        // body: { value: ... }
router.delete('/:key', deleteUserData);

export default router;
