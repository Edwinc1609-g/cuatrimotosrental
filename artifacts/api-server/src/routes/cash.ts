import { Router } from "express";
import { db, cashSessionsTable, cashTransactionsTable, alliancesTable } from "@workspace/db";
import { eq, and, sql, inArray } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

function fmtSession(s: any) {
  return { ...s, openedAt: s.openedAt?.toISOString?.() || s.openedAt, closedAt: s.closedAt?.toISOString?.() || s.closedAt };
}

function fmtTx(t: any) {
  return { ...t, createdAt: t.createdAt?.toISOString?.() || t.createdAt };
}

router.get("/cash-sessions", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { startDate, endDate } = req.query as Record<string, string>;
    let query = db.select().from(cashSessionsTable).$dynamic();
    const conds: any[] = [eq(cashSessionsTable.companyId, cid)];
    if (startDate) conds.push(sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date >= ${startDate}::date`);
    if (endDate) conds.push(sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date <= ${endDate}::date`);
    query = query.where(and(...conds));
    const rows = await query.orderBy(cashSessionsTable.openedAt);
    res.json(rows.map(fmtSession));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/cash-sessions", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [existing] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
    if (existing) return res.status(400).json({ error: "There is already an open cash session" });

    const { openingBalance, openedBy, notes } = req.body;
    const [row] = await db.insert(cashSessionsTable).values({
      companyId: cid, openingBalance: openingBalance || 0, openedBy, notes,
      status: "open", totalIncome: 0, totalExpenses: 0,
    }).returning();
    res.status(201).json(fmtSession(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/cash-sessions/current", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [row] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
    if (!row) return res.json(null);
    res.json(fmtSession(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/cash-sessions/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.id, parseInt(req.params.id)), eq(cashSessionsTable.companyId, cid)));
    if (!session) return res.status(404).json({ error: "Not found" });
    const txs = await db.select().from(cashTransactionsTable)
      .where(eq(cashTransactionsTable.cashSessionId, session.id))
      .orderBy(cashTransactionsTable.createdAt);
    res.json({ ...fmtSession(session), transactions: txs.map(fmtTx) });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/cash-sessions/:id/close", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { closingBalance, closedBy, notes } = req.body;
    const [row] = await db.update(cashSessionsTable).set({
      status: "closed", closedAt: new Date(), closingBalance, closedBy,
      ...(notes !== undefined && { notes }),
    }).where(and(eq(cashSessionsTable.id, parseInt(req.params.id)), eq(cashSessionsTable.companyId, cid))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(fmtSession(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/cash-transactions", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { cashSessionId, type, category, description, amount, reservationId, allianceId, createdBy } = req.body;

    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.id, cashSessionId), eq(cashSessionsTable.companyId, cid)));
    if (!session) return res.status(400).json({ error: "Session not found" });
    if (session.status !== "open") return res.status(400).json({ error: "Session is closed" });

    let commissionAmount: number | undefined;
    if (allianceId) {
      const [alliance] = await db.select().from(alliancesTable)
        .where(and(eq(alliancesTable.id, allianceId), eq(alliancesTable.companyId, cid)));
      if (alliance) commissionAmount = amount * (alliance.commissionPercent / 100);
    }

    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId, type, category, description, amount,
      reservationId: reservationId || null, allianceId: allianceId || null,
      commissionAmount, createdBy,
    }).returning();

    if (type === "income") {
      await db.update(cashSessionsTable).set({ totalIncome: (session.totalIncome || 0) + amount }).where(eq(cashSessionsTable.id, cashSessionId));
    } else {
      await db.update(cashSessionsTable).set({ totalExpenses: (session.totalExpenses || 0) + amount }).where(eq(cashSessionsTable.id, cashSessionId));
    }

    res.status(201).json(fmtTx(tx));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// ── Reports ──────────────────────────────────────────────────────────────────

router.get("/cash-reports/daily", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { date } = req.query as Record<string, string>;
    const sessions = await db.select().from(cashSessionsTable)
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date = ${date}::date`,
      ));
    const sessionIds = sessions.map(s => s.id);
    const allTxs = sessionIds.length > 0
      ? await db.select().from(cashTransactionsTable)
          .where(inArray(cashTransactionsTable.cashSessionId, sessionIds))
      : [];
    res.json(buildReport("daily", date, date, sessions, allTxs));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/cash-reports/weekly", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { startDate } = req.query as Record<string, string>;
    const endDate = addDays(startDate, 6);
    const sessions = await db.select().from(cashSessionsTable)
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date >= ${startDate}::date`,
        sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date <= ${endDate}::date`,
      ));
    const sessionIds = sessions.map(s => s.id);
    const allTxs = sessionIds.length > 0
      ? await db.select().from(cashTransactionsTable)
          .where(inArray(cashTransactionsTable.cashSessionId, sessionIds))
      : [];
    res.json(buildReport("weekly", startDate, endDate, sessions, allTxs));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/cash-reports/monthly", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { year, month } = req.query as Record<string, string>;
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const endDate = new Date(Date.UTC(parseInt(year), parseInt(month), 0)).toISOString().split("T")[0];
    const sessions = await db.select().from(cashSessionsTable)
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date >= ${startDate}::date`,
        sql`(${cashSessionsTable.openedAt} AT TIME ZONE 'America/Bogota')::date <= ${endDate}::date`,
      ));
    const sessionIds = sessions.map(s => s.id);
    const allTxs = sessionIds.length > 0
      ? await db.select().from(cashTransactionsTable)
          .where(inArray(cashTransactionsTable.cashSessionId, sessionIds))
      : [];
    res.json(buildReport("monthly", startDate, endDate, sessions, allTxs));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().split("T")[0];
}

function buildReport(period: string, startDate: string, endDate: string, sessions: any[], txs: any[]) {
  const totalIncome = txs.filter(t => t.type === "income").reduce((acc, t) => acc + (t.amount || 0), 0);
  const totalExpenses = txs.filter(t => t.type === "expense").reduce((acc, t) => acc + (t.amount || 0), 0);
  const totalCommissions = txs.reduce((acc, t) => acc + (t.commissionAmount || 0), 0);
  const allianceTxs = txs.filter(t => t.allianceId);
  const totalAllianceIncome = allianceTxs.filter(t => t.type === "income").reduce((acc, t) => acc + (t.amount || 0), 0);
  const totalDirectIncome = totalIncome - totalAllianceIncome;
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
    period, startDate, endDate, totalIncome, totalExpenses,
    netBalance: totalIncome - totalExpenses,
    totalDirectIncome, totalAllianceIncome, totalCommissions,
    totalReservations: txs.filter(t => t.reservationId).length,
    sessions: sessions.map(fmtSession),
    transactions: txs.map(fmtTx),
    byAlliance: Object.values(allianceMap),
  };
}

export default router;
