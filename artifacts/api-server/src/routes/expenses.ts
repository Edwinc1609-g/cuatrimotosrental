import { Router } from "express";
import { db, cashSessionsTable, cashTransactionsTable, debtsTable, debtPaymentsTable } from "@workspace/db";
import { expenseCategoriesTable } from "@workspace/db/schema";
import { eq, and, ne, desc, inArray, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

function fmtTx(t: any) {
  return { ...t, createdAt: t.createdAt?.toISOString?.() || t.createdAt };
}

// GET /expenses — list manual expense transactions for this company
router.get("/expenses", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;

    const sessions = await db.select({ id: cashSessionsTable.id })
      .from(cashSessionsTable)
      .where(eq(cashSessionsTable.companyId, cid));
    const sessionIds = sessions.map(s => s.id);
    if (sessionIds.length === 0) return res.json([]);

    const expenses = await db.select({
      id: cashTransactionsTable.id,
      cashSessionId: cashTransactionsTable.cashSessionId,
      category: cashTransactionsTable.category,
      description: cashTransactionsTable.description,
      amount: cashTransactionsTable.amount,
      createdBy: cashTransactionsTable.createdBy,
      createdAt: cashTransactionsTable.createdAt,
    })
      .from(cashTransactionsTable)
      .where(and(
        eq(cashTransactionsTable.type, "expense"),
        ne(cashTransactionsTable.category, "alliance_commission"),
      ))
      .orderBy(desc(cashTransactionsTable.createdAt));

    const filtered = expenses.filter(e => sessionIds.includes(e.cashSessionId));
    res.json(filtered.map(fmtTx));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /expenses — create a manual expense
router.post("/expenses", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { category, description, amount, createdBy } = req.body;

    if (!description?.trim()) return res.status(400).json({ error: "La descripción es requerida" });
    if (!amount || amount <= 0) return res.status(400).json({ error: "El monto debe ser mayor a 0" });

    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
    if (!session) return res.status(400).json({ error: "NO_CASH_SESSION" });

    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId: session.id,
      type: "expense",
      category: category || "general",
      description: description.trim(),
      amount: parseFloat(amount),
      createdBy: createdBy || "Operador",
    }).returning();

    await db.update(cashSessionsTable)
      .set({ totalExpenses: (session.totalExpenses || 0) + parseFloat(amount) })
      .where(eq(cashSessionsTable.id, session.id));

    res.status(201).json(fmtTx(tx));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// DELETE /expenses/:id — delete an expense and reverse from session
router.delete("/expenses/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const result = await db.transaction(async txDb => {
      const sessions = await txDb.select({ id: cashSessionsTable.id })
        .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
      const sessionIds = sessions.map(session => session.id);
      if (sessionIds.length === 0) return { ok: false as const, error: "Gasto no encontrado", status: 404 as const };

      const [expense] = await txDb.select().from(cashTransactionsTable).where(and(
        eq(cashTransactionsTable.id, id),
        eq(cashTransactionsTable.type, "expense"),
        inArray(cashTransactionsTable.cashSessionId, sessionIds),
      ));
      if (!expense) return { ok: false as const, error: "Gasto no encontrado", status: 404 as const };

      const [debtPayment] = await txDb.select().from(debtPaymentsTable)
        .where(eq(debtPaymentsTable.cashTransactionId, id));
      const [debt] = debtPayment
        ? await txDb.select().from(debtsTable).where(and(
          eq(debtsTable.id, debtPayment.debtId),
          eq(debtsTable.companyId, cid),
        ))
        : [undefined];
      if (debtPayment && !debt) {
        return { ok: false as const, error: "Cuenta por pagar no encontrada", status: 409 as const };
      }

      const [session] = await txDb.select({
        id: cashSessionsTable.id,
        closingBalance: cashSessionsTable.closingBalance,
      }).from(cashSessionsTable).where(and(
        eq(cashSessionsTable.id, expense.cashSessionId),
        eq(cashSessionsTable.companyId, cid),
      ));

      if (debtPayment && debt) {
        const restoredBalance = Math.min(debt.totalAmount, debt.balance + expense.amount);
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

      await txDb.update(cashSessionsTable).set({
        totalExpenses: sql`GREATEST(0, total_expenses - ${expense.amount})`,
        ...(session?.closingBalance !== null && session?.closingBalance !== undefined && {
          closingBalance: sql`closing_balance + ${expense.amount}`,
        }),
      }).where(and(
        eq(cashSessionsTable.id, expense.cashSessionId),
        eq(cashSessionsTable.companyId, cid),
      ));
      await txDb.delete(cashTransactionsTable).where(eq(cashTransactionsTable.id, id));
      return { ok: true as const };
    });

    if (!result.ok) return res.status(result.status).json({ error: result.error });
    res.json({ success: true });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
