import { Router, type IRouter } from "express";
import healthRouter from "./health";
import aiRouter from "./ai";
import premiumRouter from "./premium";
import storageRouter from "./storage";

const router: IRouter = Router();

router.use(healthRouter);
router.use(aiRouter);
router.use(premiumRouter);
router.use(storageRouter);

export default router;
