import { Router } from "express";
import { db } from "@workspace/db";
import { cashTransactionsTable, cashSessionsTable, reservationsTable } from "@workspace/db/schema";
import { eq, and, gte, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/dashboard/stats", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29);
    const thirtyDaysAgoStr = thirtyDaysAgo.toISOString().split("T")[0];

    const today = new Date().toISOString().split("T")[0];
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0];
    const startOfLastMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toISOString().split("T")[0];
    const endOfLastMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 0).toISOString().split("T")[0];

    // Daily income/expense for last 30 days (join sessions -> transactions)
    const dailyTxs = await db
      .select({
        day: sql<string>`date(${cashTransactionsTable.createdAt})`,
        type: cashTransactionsTable.type,
        total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)`,
      })
      .from(cashTransactionsTable)
      .innerJoin(cashSessionsTable, eq(cashTransactionsTable.cashSessionId, cashSessionsTable.id))
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        gte(sql`date(${cashTransactionsTable.createdAt})`, thirtyDaysAgoStr),
      ))
      .groupBy(sql`date(${cashTransactionsTable.createdAt})`, cashTransactionsTable.type);

    // Build daily map for last 30 days
    const dailyMap: Record<string, { income: number; expenses: number }> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      dailyMap[key] = { income: 0, expenses: 0 };
    }
    for (const tx of dailyTxs) {
      if (dailyMap[tx.day]) {
        if (tx.type === "income") dailyMap[tx.day].income = Number(tx.total);
        else dailyMap[tx.day].expenses = Number(tx.total);
      }
    }
    const dailyStats = Object.entries(dailyMap).map(([date, v]) => ({
      date,
      income: v.income,
      expenses: v.expenses,
      net: v.income - v.expenses,
    }));

    // This month totals
    const monthTxs = await db
      .select({
        type: cashTransactionsTable.type,
        total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)`,
      })
      .from(cashTransactionsTable)
      .innerJoin(cashSessionsTable, eq(cashTransactionsTable.cashSessionId, cashSessionsTable.id))
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        gte(sql`date(${cashTransactionsTable.createdAt})`, startOfMonth),
      ))
      .groupBy(cashTransactionsTable.type);

    const thisMonthIncome = Number(monthTxs.find(t => t.type === "income")?.total || 0);
    const thisMonthExpenses = Number(monthTxs.find(t => t.type === "expense")?.total || 0);

    // Last month totals
    const lastMonthTxs = await db
      .select({
        type: cashTransactionsTable.type,
        total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)`,
      })
      .from(cashTransactionsTable)
      .innerJoin(cashSessionsTable, eq(cashTransactionsTable.cashSessionId, cashSessionsTable.id))
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        gte(sql`date(${cashTransactionsTable.createdAt})`, startOfLastMonth),
        sql`date(${cashTransactionsTable.createdAt}) <= ${endOfLastMonth}`,
      ))
      .groupBy(cashTransactionsTable.type);

    const lastMonthIncome = Number(lastMonthTxs.find(t => t.type === "income")?.total || 0);
    const lastMonthExpenses = Number(lastMonthTxs.find(t => t.type === "expense")?.total || 0);

    // New clients (unique clientName) per month from reservations
    const thisMonthClients = await db
      .select({ count: sql<number>`count(distinct ${reservationsTable.clientName})` })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.companyId, cid), gte(reservationsTable.date, startOfMonth)));

    const lastMonthClients = await db
      .select({ count: sql<number>`count(distinct ${reservationsTable.clientName})` })
      .from(reservationsTable)
      .where(and(
        eq(reservationsTable.companyId, cid),
        gte(reservationsTable.date, startOfLastMonth),
        sql`${reservationsTable.date} <= ${endOfLastMonth}`,
      ));

    // Today reservations count
    const todayRes = await db
      .select({ count: sql<number>`count(*)` })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.companyId, cid), eq(reservationsTable.date, today)));

    // Today income
    const todayIncomeTx = await db
      .select({ total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)` })
      .from(cashTransactionsTable)
      .innerJoin(cashSessionsTable, eq(cashTransactionsTable.cashSessionId, cashSessionsTable.id))
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        sql`date(${cashTransactionsTable.createdAt}) = ${today}`,
        eq(cashTransactionsTable.type, "income"),
      ));

    // Reservation count this month vs last month
    const thisMonthReservations = await db
      .select({ count: sql<number>`count(*)` })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.companyId, cid), gte(reservationsTable.date, startOfMonth)));

    const lastMonthReservations = await db
      .select({ count: sql<number>`count(*)` })
      .from(reservationsTable)
      .where(and(
        eq(reservationsTable.companyId, cid),
        gte(reservationsTable.date, startOfLastMonth),
        sql`${reservationsTable.date} <= ${endOfLastMonth}`,
      ));

    res.json({
      dailyStats,
      totals: {
        income: thisMonthIncome,
        expenses: thisMonthExpenses,
        net: thisMonthIncome - thisMonthExpenses,
      },
      lastMonthTotals: {
        income: lastMonthIncome,
        expenses: lastMonthExpenses,
        net: lastMonthIncome - lastMonthExpenses,
      },
      newClients: {
        thisMonth: Number(thisMonthClients[0]?.count || 0),
        lastMonth: Number(lastMonthClients[0]?.count || 0),
      },
      reservations: {
        thisMonth: Number(thisMonthReservations[0]?.count || 0),
        lastMonth: Number(lastMonthReservations[0]?.count || 0),
      },
      todayStats: {
        reservations: Number(todayRes[0]?.count || 0),
        income: Number(todayIncomeTx[0]?.total || 0),
      },
    });
  } catch (err: any) {
    console.error("Dashboard stats error:", err);
    res.status(500).json({ error: "Error al obtener estadísticas" });
  }
});

export default router;
