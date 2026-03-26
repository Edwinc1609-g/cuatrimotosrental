import { Router } from "express";
import { db, reservationsTable, tourRoutesTable, motosTable, alliancesTable, cashSessionsTable, cashTransactionsTable, paymentMethodsTable } from "@workspace/db";
import { eq, and, gte, lte, sql, ne } from "drizzle-orm";

const router = Router();

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function generateCode(): string {
  return "QT" + Date.now().toString(36).toUpperCase();
}

function formatReservation(r: any, route?: any, moto?: any, alliance?: any) {
  return {
    ...r,
    pendingAmount: (r.totalPrice || 0) - (r.paidAmount || 0),
    createdAt: r.createdAt?.toISOString?.() || r.createdAt,
    updatedAt: r.updatedAt?.toISOString?.() || r.updatedAt,
    tourRoute: route ? { ...route, createdAt: route.createdAt?.toISOString?.(), updatedAt: route.updatedAt?.toISOString?.() } : undefined,
    moto: moto ? { ...moto, createdAt: moto.createdAt?.toISOString?.(), available: moto.status === "available" } : undefined,
    alliance: alliance ? { ...alliance, createdAt: alliance.createdAt?.toISOString?.() } : undefined,
  };
}

router.get("/reservations", async (req, res) => {
  try {
    const { startDate, endDate, status } = req.query as Record<string, string>;
    
    let query = db.select().from(reservationsTable).$dynamic();
    const conditions = [];
    if (startDate) conditions.push(gte(reservationsTable.date, startDate));
    if (endDate) conditions.push(lte(reservationsTable.date, endDate));
    if (status) conditions.push(eq(reservationsTable.status, status));
    if (conditions.length) query = query.where(and(...conditions));
    
    const rows = await query.orderBy(reservationsTable.date, reservationsTable.startTime);
    
    const routes = await db.select().from(tourRoutesTable);
    const motos = await db.select().from(motosTable);
    const alliances = await db.select().from(alliancesTable);
    
    const routeMap = Object.fromEntries(routes.map(r => [r.id, r]));
    const motoMap = Object.fromEntries(motos.map(m => [m.id, m]));
    const allianceMap = Object.fromEntries(alliances.map(a => [a.id, a]));
    
    res.json(rows.map(r => formatReservation(r, routeMap[r.tourRouteId], motoMap[r.motoId], r.allianceId ? allianceMap[r.allianceId] : undefined)));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/reservations", async (req, res) => {
  try {
    const { clientName, clientEmail, clientPhone, tourRouteId, motoId, allianceId, date, startTime, numPassengers, totalPrice, paidAmount, notes } = req.body;
    
    const [route] = await db.select().from(tourRoutesTable).where(eq(tourRoutesTable.id, tourRouteId));
    if (!route) return res.status(400).json({ error: "Route not found" });
    
    const endTime = addMinutes(startTime, route.durationMinutes);

    // ── Conflict check: reject if moto is already booked in this window ──
    if (motoId) {
      const conflicts = await db.select({ id: reservationsTable.id })
        .from(reservationsTable)
        .where(and(
          eq(reservationsTable.motoId, motoId),
          eq(reservationsTable.date, date),
          ne(reservationsTable.status, "cancelled"),
          sql`${reservationsTable.startTime} < ${endTime}`,
          sql`${reservationsTable.endTime} > ${startTime}`,
        ));
      if (conflicts.length > 0) {
        return res.status(409).json({ error: "Esta moto ya tiene una reserva en ese horario. Por favor elige otra moto u otro horario." });
      }
    }

    let commissionAmount = 0;
    let allianceData;
    if (allianceId) {
      const [alliance] = await db.select().from(alliancesTable).where(eq(alliancesTable.id, allianceId));
      if (alliance) {
        commissionAmount = totalPrice * (alliance.commissionPercent / 100);
        allianceData = alliance;
      }
    }
    
    const [row] = await db.insert(reservationsTable).values({
      reservationCode: generateCode(),
      clientName, clientEmail, clientPhone,
      tourRouteId, motoId,
      allianceId: allianceId || null,
      date, startTime, endTime,
      numPassengers: numPassengers || 1,
      totalPrice, paidAmount: paidAmount || 0,
      commissionAmount,
      status: "pending",
      notes,
    }).returning();
    
    const [moto] = await db.select().from(motosTable).where(eq(motosTable.id, motoId));
    
    res.status(201).json(formatReservation(row, route, moto, allianceData));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/reservations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [row] = await db.select().from(reservationsTable).where(eq(reservationsTable.id, id));
    if (!row) return res.status(404).json({ error: "Not found" });
    
    const [route] = row.tourRouteId ? await db.select().from(tourRoutesTable).where(eq(tourRoutesTable.id, row.tourRouteId)) : [undefined];
    const [moto] = row.motoId ? await db.select().from(motosTable).where(eq(motosTable.id, row.motoId)) : [undefined];
    const [alliance] = row.allianceId ? await db.select().from(alliancesTable).where(eq(alliancesTable.id, row.allianceId)) : [undefined];
    
    res.json(formatReservation(row, route, moto, alliance));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/reservations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { clientName, clientEmail, clientPhone, tourRouteId, motoId, allianceId, date, startTime, numPassengers, totalPrice, paidAmount, status, notes } = req.body;
    
    const existing = await db.select().from(reservationsTable).where(eq(reservationsTable.id, id));
    if (!existing[0]) return res.status(404).json({ error: "Not found" });
    
    const routeIdToUse = tourRouteId || existing[0].tourRouteId;
    const [route] = await db.select().from(tourRoutesTable).where(eq(tourRoutesTable.id, routeIdToUse));
    
    const startTimeToUse = startTime || existing[0].startTime;
    const endTime = route ? addMinutes(startTimeToUse, route.durationMinutes) : existing[0].endTime;
    
    let commissionAmount = existing[0].commissionAmount;
    const allianceIdToUse = allianceId !== undefined ? allianceId : existing[0].allianceId;
    let allianceData;
    if (allianceIdToUse) {
      const [alliance] = await db.select().from(alliancesTable).where(eq(alliancesTable.id, allianceIdToUse));
      if (alliance) {
        const price = totalPrice !== undefined ? totalPrice : existing[0].totalPrice;
        commissionAmount = price * (alliance.commissionPercent / 100);
        allianceData = alliance;
      }
    }
    
    const [row] = await db.update(reservationsTable).set({
      ...(clientName !== undefined && { clientName }),
      ...(clientEmail !== undefined && { clientEmail }),
      ...(clientPhone !== undefined && { clientPhone }),
      ...(tourRouteId !== undefined && { tourRouteId }),
      ...(motoId !== undefined && { motoId }),
      allianceId: allianceIdToUse,
      ...(date !== undefined && { date }),
      ...(startTime !== undefined && { startTime, endTime }),
      ...(numPassengers !== undefined && { numPassengers }),
      ...(totalPrice !== undefined && { totalPrice }),
      ...(paidAmount !== undefined && { paidAmount }),
      ...(status !== undefined && { status }),
      ...(notes !== undefined && { notes }),
      commissionAmount,
      updatedAt: new Date(),
    }).where(eq(reservationsTable.id, id)).returning();
    
    const [moto] = await db.select().from(motosTable).where(eq(motosTable.id, row.motoId));
    
    res.json(formatReservation(row, route, moto, allianceData));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/reservations/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(reservationsTable).where(eq(reservationsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /reservations/:id/payments — register an advance/payment against a reservation
router.post("/reservations/:id/payments", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { amount, paymentMethodId, description, paidBy } = req.body;

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: "amount must be a positive number" });
    }

    // Check reservation exists
    const [reservation] = await db.select().from(reservationsTable).where(eq(reservationsTable.id, id));
    if (!reservation) return res.status(404).json({ error: "Reservation not found" });

    // Check open cash session
    const [session] = await db.select().from(cashSessionsTable).where(eq(cashSessionsTable.status, "open"));
    if (!session) return res.status(400).json({ error: "NO_CASH_SESSION" });

    const amt = parseFloat(amount);

    // Build description
    let paymentMethodName = "Efectivo";
    if (paymentMethodId) {
      const [pm] = await db.select().from(paymentMethodsTable).where(eq(paymentMethodsTable.id, parseInt(paymentMethodId)));
      if (pm) paymentMethodName = pm.name;
    }

    const txDescription = description || `Anticipo reserva ${reservation.reservationCode} — ${paymentMethodName}`;

    // Create cash transaction
    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId: session.id,
      type: "income",
      category: "reservation_payment",
      description: txDescription,
      amount: amt,
      reservationId: id,
      paymentMethodId: paymentMethodId ? parseInt(paymentMethodId) : null,
      createdBy: paidBy || "Sistema",
    }).returning();

    // Update session totals
    await db.update(cashSessionsTable).set({ totalIncome: (session.totalIncome || 0) + amt }).where(eq(cashSessionsTable.id, session.id));

    // Update reservation paidAmount
    const newPaid = (reservation.paidAmount || 0) + amt;
    const newStatus = newPaid >= (reservation.totalPrice || 0) ? "confirmed" : reservation.status;
    const [updated] = await db.update(reservationsTable)
      .set({ paidAmount: newPaid, ...(newStatus !== reservation.status && { status: newStatus }) })
      .where(eq(reservationsTable.id, id))
      .returning();

    res.status(201).json({
      transaction: { ...tx, createdAt: tx.createdAt?.toISOString?.() || tx.createdAt },
      reservation: formatReservation(updated),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /reservations/:id/payments — list payments for a reservation
router.get("/reservations/:id/payments", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const txs = await db.select().from(cashTransactionsTable)
      .where(and(eq(cashTransactionsTable.reservationId, id), eq(cashTransactionsTable.type, "income")))
      .orderBy(cashTransactionsTable.createdAt);

    const pmIds = [...new Set(txs.map(t => t.paymentMethodId).filter(Boolean))];
    const pms = pmIds.length > 0
      ? await db.select().from(paymentMethodsTable).where(sql`${paymentMethodsTable.id} = ANY(ARRAY[${sql.join(pmIds.map(id => sql`${id}`), sql`, `)}]::int[])`)
      : [];
    const pmMap = Object.fromEntries(pms.map(p => [p.id, p]));

    res.json(txs.map(t => ({
      ...t,
      createdAt: t.createdAt?.toISOString?.() || t.createdAt,
      paymentMethod: t.paymentMethodId ? pmMap[t.paymentMethodId] : null,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
