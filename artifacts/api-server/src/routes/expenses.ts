import { Router } from "express";
import { db, cashSessionsTable, cashTransactionsTable } from "@workspace/db";
import { expenseCategoriesTable } from "@workspace/db/schema";
import { eq, and, ne, desc } from "drizzle-orm";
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

    const [tx] = await db.select().from(cashTransactionsTable).where(eq(cashTransactionsTable.id, id));
    if (!tx) return res.status(404).json({ error: "Gasto no encontrado" });

    // Verify belongs to this company
    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.id, tx.cashSessionId), eq(cashSessionsTable.companyId, cid)));
    if (!session) return res.status(404).json({ error: "No autorizado" });

    await db.delete(cashTransactionsTable).where(eq(cashTransactionsTable.id, id));

    // Reverse from session if it's still open
    if (session.status === "open") {
      await db.update(cashSessionsTable)
        .set({ totalExpenses: Math.max(0, (session.totalExpenses || 0) - tx.amount) })
        .where(eq(cashSessionsTable.id, session.id));
    }

    res.json({ success: true });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
