import { Router } from "express";
import { db, cashTransactionsTable, cashSessionsTable, reservationsTable, paymentMethodsTable, sociosTable, liquidacionesTable } from "@workspace/db";
import { eq, and, desc, gte, lte, sql, asc } from "drizzle-orm";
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
        sql`${cashTransactionsTable.cashSessionId} = ANY(ARRAY[${sql.join(sessionIds.map(id => sql`${id}`), sql`, `)}]::int[])`,
        eq(cashTransactionsTable.type, "income"),
        ...(from ? [gte(cashTransactionsTable.createdAt, new Date(from))] : []),
        ...(to ? [lte(cashTransactionsTable.createdAt, new Date(to + "T23:59:59"))] : []),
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

    // verify it belongs to company via session
    const sessions = await db.select({ id: cashSessionsTable.id })
      .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
    const sessionIds = sessions.map(s => s.id);

    const [tx] = await db.select().from(cashTransactionsTable)
      .where(and(eq(cashTransactionsTable.id, id), eq(cashTransactionsTable.type, "income"),
        sql`${cashTransactionsTable.cashSessionId} = ANY(ARRAY[${sql.join(sessionIds.map(i => sql`${i}`), sql`, `)}]::int[])`));
    if (!tx) return res.status(404).json({ error: "Not found" });

    const updates: any = {};
    if (description !== undefined) updates.description = description;
    if (amount !== undefined && parseFloat(amount) > 0) {
      const diff = parseFloat(amount) - (tx.amount || 0);
      updates.amount = parseFloat(amount);
      // Update session total
      await db.update(cashSessionsTable)
        .set({ totalIncome: sql`total_income + ${diff}` })
        .where(eq(cashSessionsTable.id, tx.cashSessionId));
    }

    const [updated] = await db.update(cashTransactionsTable).set(updates)
      .where(eq(cashTransactionsTable.id, id)).returning();
    res.json({ ...updated, createdAt: updated.createdAt?.toISOString?.() || updated.createdAt });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// DELETE /income/:id
router.delete("/income/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);

    const sessions = await db.select({ id: cashSessionsTable.id })
      .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
    const sessionIds = sessions.map(s => s.id);

    const [tx] = await db.select().from(cashTransactionsTable)
      .where(and(eq(cashTransactionsTable.id, id), eq(cashTransactionsTable.type, "income"),
        sql`${cashTransactionsTable.cashSessionId} = ANY(ARRAY[${sql.join(sessionIds.map(i => sql`${i}`), sql`, `)}]::int[])`));
    if (!tx) return res.status(404).json({ error: "Not found" });

    await db.update(cashSessionsTable)
      .set({ totalIncome: sql`GREATEST(0, total_income - ${tx.amount || 0})` })
      .where(eq(cashSessionsTable.id, tx.cashSessionId));

    await db.delete(cashTransactionsTable).where(eq(cashTransactionsTable.id, id));
    res.status(204).end();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /reports/liquidation?from=YYYY-MM-DD&to=YYYY-MM-DD
router.get("/reports/liquidation", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { from, to } = req.query as Record<string, string>;
    if (!from || !to) return res.status(400).json({ error: "from and to required" });

    const fromDate = new Date(from);
    const toDate = new Date(to + "T23:59:59");

    const sessions = await db.select({ id: cashSessionsTable.id })
      .from(cashSessionsTable).where(eq(cashSessionsTable.companyId, cid));
    const sessionIds = sessions.map(s => s.id);

    if (sessionIds.length === 0) return res.json({ totalIncome: 0, totalCommissions: 0, totalExpenses: 0, net: 0, socios: [] });

    const txs = await db.select().from(cashTransactionsTable)
      .where(and(
        sql`${cashTransactionsTable.cashSessionId} = ANY(ARRAY[${sql.join(sessionIds.map(id => sql`${id}`), sql`, `)}]::int[])`,
        gte(cashTransactionsTable.createdAt, fromDate),
        lte(cashTransactionsTable.createdAt, toDate),
      ));

    const incomeTxs = txs.filter(t => t.type === "income");
    const expenseTxs = txs.filter(t => t.type === "expense");

    const totalIncome = incomeTxs.reduce((s, t) => s + (t.amount || 0), 0);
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
