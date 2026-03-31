import { Router } from "express";
import { db, anticiposTable, reservationsTable, paymentMethodsTable, cashSessionsTable, cashTransactionsTable } from "@workspace/db";
import { eq, and, isNull } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// GET /anticipos — all pending anticipos (not yet in cash) for this company
router.get("/anticipos", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;

    const rows = await db
      .select({
        id: anticiposTable.id,
        reservationId: anticiposTable.reservationId,
        amount: anticiposTable.amount,
        paymentMethodId: anticiposTable.paymentMethodId,
        description: anticiposTable.description,
        paidBy: anticiposTable.paidBy,
        cashTransactionId: anticiposTable.cashTransactionId,
        createdAt: anticiposTable.createdAt,
        reservationCode: reservationsTable.reservationCode,
        clientName: reservationsTable.clientName,
        clientPhone: reservationsTable.clientPhone,
        totalPrice: reservationsTable.totalPrice,
        paidAmount: reservationsTable.paidAmount,
      })
      .from(anticiposTable)
      .innerJoin(reservationsTable, eq(anticiposTable.reservationId, reservationsTable.id))
      .where(and(eq(anticiposTable.companyId, cid), isNull(anticiposTable.cashTransactionId)));

    const pmIds = [...new Set(rows.map(r => r.paymentMethodId).filter(Boolean))];
    const pms = pmIds.length > 0
      ? await db.select().from(paymentMethodsTable)
          .where(eq(paymentMethodsTable.companyId, cid))
      : [];
    const pmMap = Object.fromEntries(pms.map(p => [p.id, p]));

    res.json(rows.map(r => ({
      ...r,
      createdAt: r.createdAt?.toISOString?.() || r.createdAt,
      paymentMethod: r.paymentMethodId ? pmMap[r.paymentMethodId] : null,
    })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /anticipos/:id/register-to-cash — push a single anticipo to cash
router.post("/anticipos/:id/register-to-cash", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const anticipoId = parseInt(req.params.id);

    const [anticipo] = await db.select().from(anticiposTable)
      .where(and(eq(anticiposTable.id, anticipoId), eq(anticiposTable.companyId, cid)));
    if (!anticipo) return res.status(404).json({ error: "Anticipo not found" });
    if (anticipo.cashTransactionId) return res.status(400).json({ error: "Este anticipo ya fue registrado en caja" });

    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
    if (!session) return res.status(400).json({ error: "NO_CASH_SESSION" });

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, anticipo.reservationId), eq(reservationsTable.companyId, cid)));

    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId: session.id,
      type: "income",
      category: "reservation_payment",
      description: anticipo.description || `Anticipo reserva ${reservation?.reservationCode ?? ""}`,
      amount: anticipo.amount,
      reservationId: anticipo.reservationId,
      paymentMethodId: anticipo.paymentMethodId,
      createdBy: anticipo.paidBy || "Operador",
    }).returning();

    await db.update(cashSessionsTable)
      .set({ totalIncome: (session.totalIncome || 0) + anticipo.amount })
      .where(eq(cashSessionsTable.id, session.id));

    await db.update(anticiposTable)
      .set({ cashTransactionId: tx.id })
      .where(eq(anticiposTable.id, anticipoId));

    res.status(201).json({
      transaction: { ...tx, createdAt: tx.createdAt?.toISOString?.() || tx.createdAt },
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
