import { Router } from "express";
import { db } from "@workspace/db";
import { cashTransactionsTable, cashSessionsTable, reservationsTable, motosTable, maintenanceRecordsTable } from "@workspace/db/schema";
import { eq, and, gte, lte, sql, desc, ne } from "drizzle-orm";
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

    // Daily income/expense for last 30 days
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
      date, income: v.income, expenses: v.expenses, net: v.income - v.expenses,
    }));

    // This month totals
    const monthTxs = await db
      .select({ type: cashTransactionsTable.type, total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)` })
      .from(cashTransactionsTable)
      .innerJoin(cashSessionsTable, eq(cashTransactionsTable.cashSessionId, cashSessionsTable.id))
      .where(and(eq(cashSessionsTable.companyId, cid), gte(sql`date(${cashTransactionsTable.createdAt})`, startOfMonth)))
      .groupBy(cashTransactionsTable.type);

    const thisMonthIncome = Number(monthTxs.find(t => t.type === "income")?.total || 0);
    const thisMonthExpenses = Number(monthTxs.find(t => t.type === "expense")?.total || 0);

    // Last month totals
    const lastMonthTxs = await db
      .select({ type: cashTransactionsTable.type, total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)` })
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

    // New clients this vs last month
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

    // Today
    const todayRes = await db
      .select({ count: sql<number>`count(*)` })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.companyId, cid), eq(reservationsTable.date, today)));

    const todayIncomeTx = await db
      .select({ total: sql<number>`coalesce(sum(${cashTransactionsTable.amount}), 0)` })
      .from(cashTransactionsTable)
      .innerJoin(cashSessionsTable, eq(cashTransactionsTable.cashSessionId, cashSessionsTable.id))
      .where(and(
        eq(cashSessionsTable.companyId, cid),
        sql`date(${cashTransactionsTable.createdAt}) = ${today}`,
        eq(cashTransactionsTable.type, "income"),
      ));

    // Reservation count this vs last month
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

    // --- NEW: Weekly reservation counts (last 7 days) ---
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    const sevenDaysAgoStr = sevenDaysAgo.toISOString().split("T")[0];

    const weeklyRaw = await db
      .select({ day: reservationsTable.date, count: sql<number>`count(*)` })
      .from(reservationsTable)
      .where(and(
        eq(reservationsTable.companyId, cid),
        gte(reservationsTable.date, sevenDaysAgoStr),
        ne(reservationsTable.status, "cancelled"),
      ))
      .groupBy(reservationsTable.date);

    const dayLabels = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const weeklyReservations: { label: string; date: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().split("T")[0];
      const found = weeklyRaw.find(r => r.day === key);
      weeklyReservations.push({ label: dayLabels[d.getDay()], date: key, count: Number(found?.count || 0) });
    }

    // --- NEW: Next upcoming reservation today (non-cancelled, sorted by startTime) ---
    const nowTime = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    const todayReservationsRaw = await db
      .select()
      .from(reservationsTable)
      .where(and(
        eq(reservationsTable.companyId, cid),
        eq(reservationsTable.date, today),
        ne(reservationsTable.status, "cancelled"),
        ne(reservationsTable.status, "completed"),
      ))
      .orderBy(reservationsTable.startTime)
      .limit(5);

    const upcomingToday = todayReservationsRaw.find(r => (r.startTime || "99:99") >= nowTime) || todayReservationsRaw[0] || null;

    // --- NEW: Status breakdown this month ---
    const statusRaw = await db
      .select({ status: reservationsTable.status, count: sql<number>`count(*)` })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.companyId, cid), gte(reservationsTable.date, startOfMonth)))
      .groupBy(reservationsTable.status);

    const statusBreakdown: Record<string, number> = {};
    for (const row of statusRaw) statusBreakdown[row.status] = Number(row.count);

    // --- NEW: Fleet status (motos + maintenance) ---
    const motos = await db
      .select({ id: motosTable.id, name: motosTable.name, brand: motosTable.brand, model: motosTable.model, year: motosTable.year })
      .from(motosTable)
      .where(eq(motosTable.companyId, cid))
      .orderBy(motosTable.name)
      .limit(10);

    const inMaintenance = await db
      .select({ motoId: maintenanceRecordsTable.motoId })
      .from(maintenanceRecordsTable)
      .innerJoin(motosTable, eq(maintenanceRecordsTable.motoId, motosTable.id))
      .where(and(
        eq(motosTable.companyId, cid),
        eq(maintenanceRecordsTable.status, "in_progress"),
      ));

    const maintenanceIds = new Set(inMaintenance.map(m => m.motoId));

    const todayMotoIds = new Set(
      todayReservationsRaw
        .filter(r => r.status !== "cancelled" && r.motoId)
        .map(r => r.motoId)
    );

    const fleet = motos.map(m => ({
      ...m,
      status: maintenanceIds.has(m.id) ? "maintenance" : todayMotoIds.has(m.id) ? "in_use" : "available",
    }));

    // --- NEW: Recent reservations (last 5, any date) ---
    const recentReservations = await db
      .select({
        id: reservationsTable.id,
        clientName: reservationsTable.clientName,
        date: reservationsTable.date,
        startTime: reservationsTable.startTime,
        status: reservationsTable.status,
        totalPrice: reservationsTable.totalPrice,
        paidAmount: reservationsTable.paidAmount,
        numPassengers: reservationsTable.numPassengers,
      })
      .from(reservationsTable)
      .where(eq(reservationsTable.companyId, cid))
      .orderBy(desc(reservationsTable.id))
      .limit(6);

    res.json({
      dailyStats,
      totals: { income: thisMonthIncome, expenses: thisMonthExpenses, net: thisMonthIncome - thisMonthExpenses },
      lastMonthTotals: { income: lastMonthIncome, expenses: lastMonthExpenses, net: lastMonthIncome - lastMonthExpenses },
      newClients: { thisMonth: Number(thisMonthClients[0]?.count || 0), lastMonth: Number(lastMonthClients[0]?.count || 0) },
      reservations: { thisMonth: Number(thisMonthReservations[0]?.count || 0), lastMonth: Number(lastMonthReservations[0]?.count || 0) },
      todayStats: { reservations: Number(todayRes[0]?.count || 0), income: Number(todayIncomeTx[0]?.total || 0) },
      weeklyReservations,
      upcomingToday,
      statusBreakdown,
      fleet,
      recentReservations,
    });
  } catch (err: any) {
    console.error("Dashboard stats error:", err);
    res.status(500).json({ error: "Error al obtener estadísticas" });
  }
});

export default router;
