import { Router } from 'express';
import aiRouter from './ai';
import brandingRouter from './branding';
import startRouter from './start';
import stocksRouter from './stocks';
import fundamentalsRouter from './fundamentals';
import indexesRouter from './indexes';
import generalRouter from './general';
import logosRouter from './logos';
import marketRouter from './market';
import metalsRouter from './metals';
import newsRouter from './news';
import phoneRouter from './phone';
import portfoliosRouter from './portfolios';
import reportedRouter from './reported';
import userDataRouter from './userData';

const router = Router();

router.use("/ai", aiRouter);
router.use("/branding", brandingRouter);
router.use("/start", startRouter);
router.use("/stocks", stocksRouter);
router.use("/indexes", indexesRouter);
router.use("/fundamentals", fundamentalsRouter);
router.use("/general", generalRouter);
router.use("/logos", logosRouter);
router.use("/market", marketRouter);
router.use("/metals", metalsRouter);
router.use("/news", newsRouter);
router.use("/phone", phoneRouter);
router.use("/portfolios", portfoliosRouter);
router.use("/reported", reportedRouter);
router.use("/user-data", userDataRouter);

export default router;
