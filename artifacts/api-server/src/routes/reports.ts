import { Router } from "express";
import { db, reservationsTable, alliancesTable } from "@workspace/db";
import { eq, and, gte, lte, ne } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// GET /reports/commissions?year=2026&month=3
router.get("/reports/commissions", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { year, month } = req.query as Record<string, string>;

    if (!year || !month) return res.status(400).json({ error: "year and month are required" });

    const y = parseInt(year);
    const m = parseInt(month);
    const startDate = `${y}-${String(m).padStart(2, "0")}-01`;
    const endDate = new Date(y, m, 0).toISOString().split("T")[0];

    const rows = await db
      .select({
        id: reservationsTable.id,
        reservationCode: reservationsTable.reservationCode,
        clientName: reservationsTable.clientName,
        date: reservationsTable.date,
        totalPrice: reservationsTable.totalPrice,
        commissionAmount: reservationsTable.commissionAmount,
        commissionPaid: (reservationsTable as any).commissionPaid,
        commissionPaidAt: (reservationsTable as any).commissionPaidAt,
        status: reservationsTable.status,
        allianceId: reservationsTable.allianceId,
        allianceName: alliancesTable.name,
        commissionPercent: alliancesTable.commissionPercent,
      })
      .from(reservationsTable)
      .innerJoin(alliancesTable, eq(reservationsTable.allianceId, alliancesTable.id))
      .where(and(
        eq(reservationsTable.companyId, cid),
        gte(reservationsTable.date, startDate),
        lte(reservationsTable.date, endDate),
        ne(reservationsTable.status, "cancelled"),
      ))
      .orderBy(reservationsTable.date);

    // Group by alliance
    const allianceMap: Record<number, {
      allianceId: number;
      allianceName: string;
      commissionPercent: number;
      numReservations: number;
      totalIncome: number;
      totalCommission: number;
      paidCommission: number;
      pendingCommission: number;
      reservations: any[];
    }> = {};

    for (const row of rows) {
      if (!row.allianceId) continue;
      if (!allianceMap[row.allianceId]) {
        allianceMap[row.allianceId] = {
          allianceId: row.allianceId,
          allianceName: row.allianceName,
          commissionPercent: row.commissionPercent,
          numReservations: 0,
          totalIncome: 0,
          totalCommission: 0,
          paidCommission: 0,
          pendingCommission: 0,
          reservations: [],
        };
      }
      const entry = allianceMap[row.allianceId];
      entry.numReservations++;
      entry.totalIncome += Number(row.totalPrice || 0);
      entry.totalCommission += Number(row.commissionAmount || 0);
      if (row.commissionPaid) {
        entry.paidCommission += Number(row.commissionAmount || 0);
      } else {
        entry.pendingCommission += Number(row.commissionAmount || 0);
      }
      entry.reservations.push({
        id: row.id,
        reservationCode: row.reservationCode,
        clientName: row.clientName,
        date: row.date,
        totalPrice: Number(row.totalPrice || 0),
        commissionAmount: Number(row.commissionAmount || 0),
        commissionPaid: row.commissionPaid,
        commissionPaidAt: row.commissionPaidAt?.toISOString?.() || row.commissionPaidAt,
        status: row.status,
      });
    }

    const byAlliance = Object.values(allianceMap).sort((a, b) => b.totalCommission - a.totalCommission);
    const totalCommission = byAlliance.reduce((s, a) => s + a.totalCommission, 0);
    const paidCommission = byAlliance.reduce((s, a) => s + a.paidCommission, 0);
    const pendingCommission = byAlliance.reduce((s, a) => s + a.pendingCommission, 0);
    const totalIncome = byAlliance.reduce((s, a) => s + a.totalIncome, 0);

    res.json({
      period: { year: y, month: m, startDate, endDate },
      summary: { totalCommission, paidCommission, pendingCommission, totalIncome },
      byAlliance,
    });
  } catch (err: any) {
    console.error("Commission report error:", err);
    res.status(500).json({ error: "Error al generar reporte de comisiones" });
  }
});

export default router;
