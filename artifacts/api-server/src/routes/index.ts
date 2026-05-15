import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import tourRoutesRouter from "./tourRoutes";
import motosRouter from "./motos";
import alliancesRouter from "./alliances";
import reservationsRouter from "./reservations";
import cashRouter from "./cash";
import maintenanceRouter from "./maintenance";
import paymentMethodsRouter from "./paymentMethods";
import businessSettingsRouter from "./businessSettings";
import usersRouter from "./users";
import passengersRouter from "./passengers";
import dashboardRouter from "./dashboard";
import clientsRouter from "./clients";
import migrationRouter from "./migration";
import reportsRouter from "./reports";
import expenseCategoriesRouter from "./expenseCategories";
import expensesRouter from "./expenses";
import anticiposRouter from "./anticipos";
import sociosRouter from "./socios";
import incomeRouter from "./income";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);       // public — no auth required
router.use(tourRoutesRouter);
router.use(motosRouter);
router.use(alliancesRouter);
router.use(reservationsRouter);
router.use(cashRouter);
router.use(maintenanceRouter);
router.use(paymentMethodsRouter);
router.use(businessSettingsRouter);
router.use(usersRouter);
router.use(passengersRouter);
router.use(dashboardRouter);
router.use(clientsRouter);
router.use(migrationRouter);
router.use(reportsRouter);
router.use(expenseCategoriesRouter);
router.use(expensesRouter);
router.use(anticiposRouter);
router.use(sociosRouter);
router.use(incomeRouter);

export default router;
