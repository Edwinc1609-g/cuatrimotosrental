import { Router, type IRouter } from "express";
import healthRouter from "./health";
import tourRoutesRouter from "./tourRoutes";
import motosRouter from "./motos";
import alliancesRouter from "./alliances";
import reservationsRouter from "./reservations";
import cashRouter from "./cash";
import maintenanceRouter from "./maintenance";
import paymentMethodsRouter from "./paymentMethods";
import businessSettingsRouter from "./businessSettings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(tourRoutesRouter);
router.use(motosRouter);
router.use(alliancesRouter);
router.use(reservationsRouter);
router.use(cashRouter);
router.use(maintenanceRouter);
router.use(paymentMethodsRouter);
router.use(businessSettingsRouter);

export default router;
