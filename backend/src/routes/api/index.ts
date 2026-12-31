import { Router } from 'express';
import stocksRouter from './stocks';
import indexesRouter from './indexes';
import generalRouter from './general';
import logosRouter from './logos';
import marketRouter from './market';
import phoneRouter from './phone';
import portfoliosRouter from './portfolios';
import userDataRouter from './userData';

const router = Router();

router.use("/stocks", stocksRouter);
router.use("/indexes", indexesRouter);
router.use("/general", generalRouter);
router.use("/logos", logosRouter);
router.use("/market", marketRouter);
router.use("/phone", phoneRouter);
router.use("/portfolios", portfoliosRouter);
router.use("/user-data", userDataRouter);

export default router;
