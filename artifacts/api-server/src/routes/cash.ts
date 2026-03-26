import { Router } from "express";
import { db, cashSessionsTable, cashTransactionsTable, alliancesTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";

const router = Router();

function fmtSession(s: any) {
  return {
    ...s,
    openedAt: s.openedAt?.toISOString?.() || s.openedAt,
    closedAt: s.closedAt?.toISOString?.() || s.closedAt,
  };
}

function fmtTx(t: any) {
  return { ...t, createdAt: t.createdAt?.toISOString?.() || t.createdAt };
}

// List sessions
router.get("/cash-sessions", async (req, res) => {
  try {
    const { startDate, endDate } = req.query as Record<string, string>;
    let query = db.select().from(cashSessionsTable).$dynamic();
    const conds = [];
    if (startDate) conds.push(gte(sql`date(${cashSessionsTable.openedAt})`, startDate));
    if (endDate) conds.push(lte(sql`date(${cashSessionsTable.openedAt})`, endDate));
    if (conds.length) query = query.where(and(...conds));
    const rows = await query.orderBy(cashSessionsTable.openedAt);
    res.json(rows.map(fmtSession));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Open new session
router.post("/cash-sessions", async (req, res) => {
  try {
    // Check no open session
    const [existing] = await db.select().from(cashSessionsTable).where(eq(cashSessionsTable.status, "open"));
    if (existing) return res.status(400).json({ error: "There is already an open cash session" });
    
    const { openingBalance, openedBy, notes } = req.body;
    const [row] = await db.insert(cashSessionsTable).values({
      openingBalance: openingBalance || 0,
      openedBy,
      notes,
      status: "open",
      totalIncome: 0,
      totalExpenses: 0,
    }).returning();
    res.status(201).json(fmtSession(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get current open session
router.get("/cash-sessions/current", async (req, res) => {
  try {
    const [row] = await db.select().from(cashSessionsTable).where(eq(cashSessionsTable.status, "open"));
    if (!row) return res.json(null);
    res.json(fmtSession(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Get session detail with transactions
router.get("/cash-sessions/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [session] = await db.select().from(cashSessionsTable).where(eq(cashSessionsTable.id, id));
    if (!session) return res.status(404).json({ error: "Not found" });
    const txs = await db.select().from(cashTransactionsTable).where(eq(cashTransactionsTable.cashSessionId, id)).orderBy(cashTransactionsTable.createdAt);
    res.json({ ...fmtSession(session), transactions: txs.map(fmtTx) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Close session
router.post("/cash-sessions/:id/close", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { closingBalance, closedBy, notes } = req.body;
    const [row] = await db.update(cashSessionsTable).set({
      status: "closed",
      closedAt: new Date(),
      closingBalance,
      closedBy,
      ...(notes !== undefined && { notes }),
    }).where(eq(cashSessionsTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(fmtSession(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Create transaction
router.post("/cash-transactions", async (req, res) => {
  try {
    const { cashSessionId, type, category, description, amount, reservationId, allianceId, createdBy } = req.body;
    
    const [session] = await db.select().from(cashSessionsTable).where(eq(cashSessionsTable.id, cashSessionId));
    if (!session) return res.status(400).json({ error: "Session not found" });
    if (session.status !== "open") return res.status(400).json({ error: "Session is closed" });
    
    let commissionAmount: number | undefined;
    if (allianceId) {
      const [alliance] = await db.select().from(alliancesTable).where(eq(alliancesTable.id, allianceId));
      if (alliance) commissionAmount = amount * (alliance.commissionPercent / 100);
    }
    
    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId, type, category, description, amount,
      reservationId: reservationId || null,
      allianceId: allianceId || null,
      commissionAmount,
      createdBy,
    }).returning();
    
    // Update session totals
    if (type === "income") {
      await db.update(cashSessionsTable).set({ totalIncome: (session.totalIncome || 0) + amount }).where(eq(cashSessionsTable.id, cashSessionId));
    } else {
      await db.update(cashSessionsTable).set({ totalExpenses: (session.totalExpenses || 0) + amount }).where(eq(cashSessionsTable.id, cashSessionId));
    }
    
    res.status(201).json(fmtTx(tx));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Daily report
router.get("/cash-reports/daily", async (req, res) => {
  try {
    const { date } = req.query as Record<string, string>;
    const sessions = await db.select().from(cashSessionsTable)
      .where(eq(sql`date(${cashSessionsTable.openedAt})`, date));
    
    const allTxs = sessions.length > 0
      ? await db.select().from(cashTransactionsTable)
          .where(sql`${cashTransactionsTable.cashSessionId} = ANY(${sessions.map(s => s.id)})`)
      : [];
    
    const report = buildReport("daily", date, date, sessions, allTxs);
    res.json(report);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Weekly report
router.get("/cash-reports/weekly", async (req, res) => {
  try {
    const { startDate } = req.query as Record<string, string>;
    const endDate = addDays(startDate, 6);
    const sessions = await db.select().from(cashSessionsTable)
      .where(and(
        gte(sql`date(${cashSessionsTable.openedAt})`, startDate),
        lte(sql`date(${cashSessionsTable.openedAt})`, endDate)
      ));
    
    const sessionIds = sessions.map(s => s.id);
    const allTxs = sessionIds.length > 0
      ? await db.select().from(cashTransactionsTable)
          .where(sql`${cashTransactionsTable.cashSessionId} = ANY(ARRAY[${sql.join(sessionIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
      : [];
    
    const report = buildReport("weekly", startDate, endDate, sessions, allTxs);
    res.json(report);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// Monthly report
router.get("/cash-reports/monthly", async (req, res) => {
  try {
    const { year, month } = req.query as Record<string, string>;
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(parseInt(year), parseInt(month), 0).toISOString().split("T")[0];
    
    const sessions = await db.select().from(cashSessionsTable)
      .where(and(
        gte(sql`date(${cashSessionsTable.openedAt})`, startDate),
        lte(sql`date(${cashSessionsTable.openedAt})`, endDate)
      ));
    
    const sessionIds = sessions.map(s => s.id);
    const allTxs = sessionIds.length > 0
      ? await db.select().from(cashTransactionsTable)
          .where(sql`${cashTransactionsTable.cashSessionId} = ANY(ARRAY[${sql.join(sessionIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
      : [];
    
    const report = buildReport("monthly", startDate, endDate, sessions, allTxs);
    res.json(report);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function buildReport(period: string, startDate: string, endDate: string, sessions: any[], txs: any[]) {
  const totalIncome = txs.filter(t => t.type === "income").reduce((acc, t) => acc + (t.amount || 0), 0);
  const totalExpenses = txs.filter(t => t.type === "expense").reduce((acc, t) => acc + (t.amount || 0), 0);
  const totalCommissions = txs.reduce((acc, t) => acc + (t.commissionAmount || 0), 0);
  const allianceTxs = txs.filter(t => t.allianceId);
  const totalAllianceIncome = allianceTxs.filter(t => t.type === "income").reduce((acc, t) => acc + (t.amount || 0), 0);
  const totalDirectIncome = totalIncome - totalAllianceIncome;

  // Group by alliance
  const allianceMap: Record<number, any> = {};
  for (const tx of allianceTxs) {
    if (!allianceMap[tx.allianceId]) {
      allianceMap[tx.allianceId] = { allianceId: tx.allianceId, allianceName: `Alliance ${tx.allianceId}`, totalIncome: 0, commissionAmount: 0, numReservations: 0 };
    }
    if (tx.type === "income") allianceMap[tx.allianceId].totalIncome += tx.amount || 0;
    allianceMap[tx.allianceId].commissionAmount += tx.commissionAmount || 0;
    if (tx.reservationId) allianceMap[tx.allianceId].numReservations++;
  }

  return {
    period,
    startDate,
    endDate,
    totalIncome,
    totalExpenses,
    netBalance: totalIncome - totalExpenses,
    totalDirectIncome,
    totalAllianceIncome,
    totalCommissions,
    totalReservations: txs.filter(t => t.reservationId).length,
    sessions: sessions.map(fmtSession),
    transactions: txs.map(fmtTx),
    byAlliance: Object.values(allianceMap),
  };
}

export default router;
