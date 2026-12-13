import { Router } from "express";
import { db, cashTransactionsTable, cashSessionsTable, reservationsTable, paymentMethodsTable, sociosTable, liquidacionesTable, anticiposTable, debtsTable, debtPaymentsTable } from "@workspace/db";
import { eq, and, desc, gte, lte, sql, asc, inArray } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// GET /income — all income transactions for company (with filters)
router.get("/income", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { from, to } = req.query as Record<string, string>;

    const sessions = await db.select({ id: cashSessionsTable.id })
      .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
    const sessionIds = sessions.map(s => s.id);
    if (sessionIds.length === 0) return res.json([]);

    let txs = await db.select().from(cashTransactionsTable)
      .where(and(
        inArray(cashTransactionsTable.cashSessionId, sessionIds),
        eq(cashTransactionsTable.type, "income"),
        ...(from ? [sql`(${cashTransactionsTable.createdAt} AT TIME ZONE 'America/Bogota')::date >= ${from}::date`] : []),
        ...(to ? [sql`(${cashTransactionsTable.createdAt} AT TIME ZONE 'America/Bogota')::date <= ${to}::date`] : []),
      ))
      .orderBy(desc(cashTransactionsTable.createdAt));

    const pmIds = [...new Set(txs.map(t => t.paymentMethodId).filter(Boolean))];
    const pms = pmIds.length > 0
      ? await db.select().from(paymentMethodsTable).where(eq(paymentMethodsTable.companyId, cid))
      : [];
    const pmMap = Object.fromEntries(pms.map(p => [p.id, p]));

    const resIds = [...new Set(txs.map(t => t.reservationId).filter(Boolean))];
    const reservations = resIds.length > 0
      ? await db.select({ id: reservationsTable.id, reservationCode: reservationsTable.reservationCode, clientName: reservationsTable.clientName })
          .from(reservationsTable).where(eq(reservationsTable.companyId, cid))
      : [];
    const resMap = Object.fromEntries(reservations.map(r => [r.id, r]));

    res.json(txs.map(t => ({
      ...t,
      createdAt: t.createdAt?.toISOString?.() || t.createdAt,
      paymentMethod: t.paymentMethodId ? pmMap[t.paymentMethodId] : null,
      reservation: t.reservationId ? resMap[t.reservationId] : null,
    })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// PUT /income/:id — edit description / amount
router.put("/income/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { description, amount } = req.body;
    const parsedAmount = amount === undefined ? undefined : Number(amount);
    if (parsedAmount !== undefined && (!Number.isFinite(parsedAmount) || parsedAmount <= 0)) {
      return res.status(400).json({ error: "El monto debe ser mayor que cero" });
    }
    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({ error: "La descripción debe ser texto" });
    }

    const result = await db.transaction(async (txDb) => {
      const sessions = await txDb.select({ id: cashSessionsTable.id })
        .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
      const sessionIds = sessions.map(session => session.id);
      if (sessionIds.length === 0) return null;

      const [income] = await txDb.select().from(cashTransactionsTable)
        .where(and(
          eq(cashTransactionsTable.id, id),
          eq(cashTransactionsTable.type, "income"),
          inArray(cashTransactionsTable.cashSessionId, sessionIds),
        ));
      if (!income) return null;

      const updatedAmount = parsedAmount ?? income.amount;
      const amountDifference = updatedAmount - income.amount;
      const [debtPayment] = await txDb.select().from(debtPaymentsTable)
        .where(eq(debtPaymentsTable.cashTransactionId, id));
      let updatedDebtBalance: number | null = null;
      if (debtPayment && amountDifference !== 0) {
        const [debt] = await txDb.select().from(debtsTable).where(and(
          eq(debtsTable.id, debtPayment.debtId),
          eq(debtsTable.companyId, cid),
        ));
        if (!debt) return { ok: false as const, error: "Cuenta por cobrar no encontrada", status: 409 as const };
        updatedDebtBalance = debt.balance - amountDifference;
        if (updatedDebtBalance < 0) {
          return { ok: false as const, error: "El monto actualizado supera el saldo total de la cuenta", status: 400 as const };
        }
      }

      const [session] = await txDb.select({
        id: cashSessionsTable.id,
        closingBalance: cashSessionsTable.closingBalance,
      }).from(cashSessionsTable).where(and(
        eq(cashSessionsTable.id, income.cashSessionId),
        eq(cashSessionsTable.companyId, cid),
      ));

      const [updated] = await txDb.update(cashTransactionsTable).set({
        ...(description !== undefined && { description }),
        ...(parsedAmount !== undefined && { amount: updatedAmount }),
      }).where(eq(cashTransactionsTable.id, id)).returning();

      if (amountDifference !== 0) {
        await txDb.update(cashSessionsTable).set({
          totalIncome: sql`GREATEST(0, total_income + ${amountDifference})`,
          ...(session?.closingBalance !== null && session?.closingBalance !== undefined && {
            closingBalance: sql`closing_balance + ${amountDifference}`,
          }),
        }).where(and(
          eq(cashSessionsTable.id, income.cashSessionId),
          eq(cashSessionsTable.companyId, cid),
        ));

        if (income.reservationId) {
          await txDb.update(reservationsTable).set({
            paidAmount: sql`GREATEST(0, paid_amount + ${amountDifference})`,
          }).where(and(
            eq(reservationsTable.id, income.reservationId),
            eq(reservationsTable.companyId, cid),
          ));
        }

        if (debtPayment && updatedDebtBalance !== null) {
          await txDb.update(debtsTable).set({
            balance: updatedDebtBalance,
            status: updatedDebtBalance === 0 ? "paid" : "open",
            updatedAt: new Date(),
          }).where(and(
            eq(debtsTable.id, debtPayment.debtId),
            eq(debtsTable.companyId, cid),
          ));
        }
      }

      await txDb.update(anticiposTable).set({
        ...(parsedAmount !== undefined && { amount: updatedAmount }),
        ...(description !== undefined && { description }),
      }).where(and(
        eq(anticiposTable.cashTransactionId, id),
        eq(anticiposTable.companyId, cid),
      ));

      return { ok: true as const, updated };
    });

    if (!result) return res.status(404).json({ error: "Not found" });
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    res.json({ ...result.updated, createdAt: result.updated.createdAt?.toISOString?.() || result.updated.createdAt });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// DELETE /income/:id
router.delete("/income/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const deleted = await db.transaction(async (txDb) => {
      const sessions = await txDb.select({ id: cashSessionsTable.id })
        .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
      const sessionIds = sessions.map(session => session.id);
      if (sessionIds.length === 0) return false;

      const [income] = await txDb.select().from(cashTransactionsTable)
        .where(and(
          eq(cashTransactionsTable.id, id),
          eq(cashTransactionsTable.type, "income"),
          inArray(cashTransactionsTable.cashSessionId, sessionIds),
        ));
      if (!income) return false;
      const [debtPayment] = await txDb.select().from(debtPaymentsTable)
        .where(eq(debtPaymentsTable.cashTransactionId, id));
      const [debt] = debtPayment
        ? await txDb.select().from(debtsTable).where(and(
          eq(debtsTable.id, debtPayment.debtId),
          eq(debtsTable.companyId, cid),
        ))
        : [undefined];
      if (debtPayment && !debt) {
        return { error: "Cuenta por cobrar no encontrada", status: 409 as const };
      }

      const [session] = await txDb.select({
        closingBalance: cashSessionsTable.closingBalance,
      }).from(cashSessionsTable).where(and(
        eq(cashSessionsTable.id, income.cashSessionId),
        eq(cashSessionsTable.companyId, cid),
      ));

      await txDb.delete(anticiposTable).where(and(
        eq(anticiposTable.cashTransactionId, id),
        eq(anticiposTable.companyId, cid),
      ));
      if (debtPayment && debt) {
        const restoredBalance = Math.min(debt.totalAmount, debt.balance + income.amount);
        await txDb.update(debtsTable).set({
          balance: restoredBalance,
          status: restoredBalance === 0 ? "paid" : "open",
          updatedAt: new Date(),
        }).where(and(
          eq(debtsTable.id, debt.id),
          eq(debtsTable.companyId, cid),
        ));
        await txDb.delete(debtPaymentsTable).where(eq(debtPaymentsTable.id, debtPayment.id));
      }

      if (income.reservationId) {
        await txDb.update(reservationsTable).set({
          paidAmount: sql`GREATEST(0, paid_amount - ${income.amount})`,
        }).where(and(
          eq(reservationsTable.id, income.reservationId),
          eq(reservationsTable.companyId, cid),
        ));
      }

      await txDb.update(cashSessionsTable).set({
        totalIncome: sql`GREATEST(0, total_income - ${income.amount})`,
        ...(session?.closingBalance !== null && session?.closingBalance !== undefined && {
          closingBalance: sql`closing_balance - ${income.amount}`,
        }),
      }).where(and(
        eq(cashSessionsTable.id, income.cashSessionId),
        eq(cashSessionsTable.companyId, cid),
      ));

      await txDb.delete(cashTransactionsTable).where(eq(cashTransactionsTable.id, id));
      return true;
    });
    if (!deleted) return res.status(404).json({ error: "Not found" });
    if (typeof deleted === "object" && "error" in deleted) {
      return res.status(deleted.status).json({ error: deleted.error });
    }
    res.status(204).end();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /reports/liquidation?from=YYYY-MM-DD&to=YYYY-MM-DD
router.get("/reports/liquidation", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { from, to } = req.query as Record<string, string>;
    if (!from || !to) return res.status(400).json({ error: "from and to required" });

    const sessions = await db.select({ id: cashSessionsTable.id })
      .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
    const sessionIds = sessions.map(s => s.id);

    const [completedSales] = await db.select({
      total: sql<number>`coalesce(sum(${reservationsTable.totalPrice}), 0)`,
    }).from(reservationsTable).where(and(
      eq(reservationsTable.companyId, cid),
      eq(reservationsTable.status, "completed"),
      gte(reservationsTable.date, from),
      lte(reservationsTable.date, to),
    ));

    const txs = sessionIds.length > 0
      ? await db.select().from(cashTransactionsTable)
        .where(and(
          inArray(cashTransactionsTable.cashSessionId, sessionIds),
          sql`(${cashTransactionsTable.createdAt} AT TIME ZONE 'America/Bogota')::date >= ${from}::date`,
          sql`(${cashTransactionsTable.createdAt} AT TIME ZONE 'America/Bogota')::date <= ${to}::date`,
        ))
      : [];

    const expenseTxs = txs.filter(t => t.type === "expense");

    const totalIncome = Number(completedSales?.total || 0);
    const commissionTxs = expenseTxs.filter(t => t.category === "commission");
    const operationalTxs = expenseTxs.filter(t => t.category !== "commission");
    const totalCommissions = commissionTxs.reduce((s, t) => s + (t.amount || 0), 0);
    const totalExpenses = operationalTxs.reduce((s, t) => s + (t.amount || 0), 0);
    const net = totalIncome - totalCommissions - totalExpenses;

    const socios = await db.select().from(sociosTable).where(and(eq(sociosTable.companyId, cid), eq(sociosTable.active, true)));
    const socioSplit = socios.map(s => ({
      id: s.id,
      name: s.name,
      percentage: s.percentage,
      amount: net * (s.percentage / 100),
    }));

    res.json({
      from, to,
      totalIncome,
      totalCommissions,
      commissionDetails: commissionTxs.map(t => ({ id: t.id, description: t.description, amount: t.amount, createdAt: t.createdAt?.toISOString?.() || t.createdAt })),
      totalExpenses,
      expenseDetails: operationalTxs.map(t => ({ id: t.id, description: t.description, amount: t.amount, createdAt: t.createdAt?.toISOString?.() || t.createdAt })),
      net,
      socios: socioSplit,
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /reports/liquidation/close — save a closed liquidation period
router.post("/reports/liquidation/close", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { from, to, totalIncome, totalCommissions, totalExpenses, net, socios, closedBy } = req.body;
    if (!from || !to) return res.status(400).json({ error: "from and to required" });

    const [row] = await db.insert(liquidacionesTable).values({
      companyId: cid,
      fromDate: from,
      toDate: to,
      totalIncome: totalIncome || 0,
      totalCommissions: totalCommissions || 0,
      totalExpenses: totalExpenses || 0,
      net: net || 0,
      sociosSnapshot: JSON.stringify(socios || []),
      closedBy: closedBy || null,
    }).returning();

    res.status(201).json({ ...row, sociosSnapshot: JSON.parse(row.sociosSnapshot) });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /reports/liquidation/history — list all closed liquidations
router.get("/reports/liquidation/history", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(liquidacionesTable)
      .where(eq(liquidacionesTable.companyId, cid))
      .orderBy(desc(liquidacionesTable.closedAt));

    res.json(rows.map(r => ({
      ...r,
      closedAt: r.closedAt?.toISOString?.() || r.closedAt,
      sociosSnapshot: (() => { try { return JSON.parse(r.sociosSnapshot); } catch { return []; } })(),
    })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
