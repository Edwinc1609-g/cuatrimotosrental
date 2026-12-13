import { Router } from "express";
import { db, reservationsTable, tourRoutesTable, motosTable, alliancesTable, cashSessionsTable, cashTransactionsTable, paymentMethodsTable, anticiposTable } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq, and, gte, lte, sql, ne, inArray } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { upsertClient } from "./clients";

const router = Router();

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function generateCode(): string {
  return "QT" + Date.now().toString(36).toUpperCase();
}

function formatReservation(r: any, route?: any, moto?: any, alliance?: any, guide?: any) {
  return {
    ...r,
    pendingAmount: (r.totalPrice || 0) - (r.paidAmount || 0),
    createdAt: r.createdAt?.toISOString?.() || r.createdAt,
    updatedAt: r.updatedAt?.toISOString?.() || r.updatedAt,
    tourRoute: route ? { ...route, createdAt: route.createdAt?.toISOString?.(), updatedAt: route.updatedAt?.toISOString?.() } : undefined,
    moto: moto ? { ...moto, createdAt: moto.createdAt?.toISOString?.(), available: moto.status === "available" } : undefined,
    alliance: alliance ? { ...alliance, createdAt: alliance.createdAt?.toISOString?.() } : undefined,
    guide: guide ? { id: guide.id, name: guide.name, email: guide.email, role: guide.role } : null,
  };
}

router.get("/reservations", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { startDate, endDate, status } = req.query as Record<string, string>;

    let query = db.select().from(reservationsTable).$dynamic();
    const conditions: any[] = [eq(reservationsTable.companyId, cid)];
    if (startDate) conditions.push(gte(reservationsTable.date, startDate));
    if (endDate) conditions.push(lte(reservationsTable.date, endDate));
    if (status) conditions.push(eq(reservationsTable.status, status));
    if ((req.query as any).pendingCommissions === "true") {
      conditions.push(eq(reservationsTable.commissionPaid, false));
      conditions.push(ne(reservationsTable.status, "cancelled"));
      conditions.push(sql`${reservationsTable.allianceId} IS NOT NULL`);
      conditions.push(sql`${reservationsTable.commissionAmount} > 0`);
    }
    query = query.where(and(...conditions));

    const rows = await query.orderBy(reservationsTable.date, reservationsTable.startTime);

    const routes = await db.select().from(tourRoutesTable).where(eq(tourRoutesTable.companyId, cid));
    const motos = await db.select().from(motosTable).where(eq(motosTable.companyId, cid));
    const alliances = await db.select().from(alliancesTable).where(eq(alliancesTable.companyId, cid));
    const guides = await db.select().from(usersTable).where(eq(usersTable.companyId, cid));

    const routeMap = Object.fromEntries(routes.map(r => [r.id, r]));
    const motoMap = Object.fromEntries(motos.map(m => [m.id, m]));
    const allianceMap = Object.fromEntries(alliances.map(a => [a.id, a]));
    const guideMap = Object.fromEntries(guides.map(g => [g.id, g]));

    res.json(rows.map(r => formatReservation(r, routeMap[r.tourRouteId], motoMap[r.motoId], r.allianceId ? allianceMap[r.allianceId] : undefined, r.guideId ? guideMap[r.guideId] : undefined)));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/reservations", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { clientName, clientEmail, clientPhone, clientDocumentType, clientDocumentNumber, clientBirthDate, clientEmergencyContact, clientEmergencyPhone, clientId, tourRouteId, motoId, allianceId, guideId, date, startTime, numPassengers, totalPrice, paidAmount, notes } = req.body;

    const [route] = await db.select().from(tourRoutesTable)
      .where(and(eq(tourRoutesTable.id, tourRouteId), eq(tourRoutesTable.companyId, cid)));
    if (!route) return res.status(400).json({ error: "Route not found" });

    const endTime = addMinutes(startTime, route.durationMinutes);

    if (motoId) {
      const conflicts = await db.select({ id: reservationsTable.id })
        .from(reservationsTable)
        .where(and(
          eq(reservationsTable.companyId, cid),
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
      const [alliance] = await db.select().from(alliancesTable)
        .where(and(eq(alliancesTable.id, allianceId), eq(alliancesTable.companyId, cid)));
      if (alliance) { commissionAmount = totalPrice * (alliance.commissionPercent / 100); allianceData = alliance; }
    }

    let guideData;
    if (guideId) {
      const [guide] = await db.select().from(usersTable)
        .where(and(eq(usersTable.id, guideId), eq(usersTable.companyId, cid), eq(usersTable.active, true)));
      if (guide) guideData = guide;
    }

    const [row] = await db.insert(reservationsTable).values({
      companyId: cid, reservationCode: generateCode(),
      clientName, clientEmail, clientPhone,
      tourRouteId, motoId, allianceId: allianceId || null,
      guideId: guideData?.id || null,
      date, startTime, endTime, numPassengers: numPassengers || 1,
      totalPrice, paidAmount: paidAmount || 0, commissionAmount, status: "confirmed", notes,
    }).returning();

    const [moto] = motoId
      ? await db.select().from(motosTable).where(and(eq(motosTable.id, motoId), eq(motosTable.companyId, cid)))
      : [undefined];

    // Register or reuse the titular in the clients catalog before completing the reservation.
    await upsertClient(cid, {
      name: clientName,
      phone: clientPhone,
      email: clientEmail,
      documentType: clientDocumentType,
      documentNumber: clientDocumentNumber,
      birthDate: clientBirthDate,
      emergencyContact: clientEmergencyContact,
      emergencyPhone: clientEmergencyPhone,
    });

    res.status(201).json(formatReservation(row, route, moto, allianceData, guideData));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/reservations/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [row] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, parseInt(req.params.id)), eq(reservationsTable.companyId, cid)));
    if (!row) return res.status(404).json({ error: "Not found" });

    const [route] = row.tourRouteId
      ? await db.select().from(tourRoutesTable).where(and(eq(tourRoutesTable.id, row.tourRouteId), eq(tourRoutesTable.companyId, cid)))
      : [undefined];
    const [moto] = row.motoId
      ? await db.select().from(motosTable).where(and(eq(motosTable.id, row.motoId), eq(motosTable.companyId, cid)))
      : [undefined];
    const [alliance] = row.allianceId
      ? await db.select().from(alliancesTable).where(and(eq(alliancesTable.id, row.allianceId), eq(alliancesTable.companyId, cid)))
      : [undefined];
    const [guide] = row.guideId
      ? await db.select().from(usersTable).where(eq(usersTable.id, row.guideId))
      : [undefined];

    res.json(formatReservation(row, route, moto, alliance, guide));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/reservations/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { clientName, clientEmail, clientPhone, tourRouteId, motoId, allianceId, guideId, date, startTime, numPassengers, totalPrice, paidAmount, status, notes } = req.body;

    const [existing] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
    if (!existing) return res.status(404).json({ error: "Not found" });

    const routeIdToUse = tourRouteId || existing.tourRouteId;
    const [route] = await db.select().from(tourRoutesTable)
      .where(and(eq(tourRoutesTable.id, routeIdToUse), eq(tourRoutesTable.companyId, cid)));

    const startTimeToUse = startTime || existing.startTime;
    const endTime = route ? addMinutes(startTimeToUse, route.durationMinutes) : existing.endTime;

    let commissionAmount = existing.commissionAmount;
    const allianceIdToUse = allianceId !== undefined ? allianceId : existing.allianceId;
    let allianceData;
    if (allianceIdToUse) {
      const [alliance] = await db.select().from(alliancesTable)
        .where(and(eq(alliancesTable.id, allianceIdToUse), eq(alliancesTable.companyId, cid)));
      if (alliance) {
        const price = totalPrice !== undefined ? totalPrice : existing.totalPrice;
        commissionAmount = price * (alliance.commissionPercent / 100);
        allianceData = alliance;
      }
    }

    let guideData;
    const guideIdToUse = guideId !== undefined ? (guideId || null) : existing.guideId;
    if (guideIdToUse) {
      const [guide] = await db.select().from(usersTable)
        .where(and(eq(usersTable.id, guideIdToUse), eq(usersTable.companyId, cid)));
      if (guide) guideData = guide;
    }

    const [row] = await db.update(reservationsTable).set({
      ...(clientName !== undefined && { clientName }),
      ...(clientEmail !== undefined && { clientEmail }),
      ...(clientPhone !== undefined && { clientPhone }),
      ...(tourRouteId !== undefined && { tourRouteId }),
      ...(motoId !== undefined && { motoId }),
      allianceId: allianceIdToUse,
      guideId: guideIdToUse,
      ...(date !== undefined && { date }),
      ...(startTime !== undefined && { startTime, endTime }),
      ...(numPassengers !== undefined && { numPassengers }),
      ...(totalPrice !== undefined && { totalPrice }),
      ...(paidAmount !== undefined && { paidAmount }),
      ...(status !== undefined && { status }),
      ...(notes !== undefined && { notes }),
      commissionAmount, updatedAt: new Date(),
    }).where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid))).returning();

    const motoIdFinal = row.motoId;
    const [moto] = motoIdFinal
      ? await db.select().from(motosTable).where(and(eq(motosTable.id, motoIdFinal), eq(motosTable.companyId, cid)))
      : [undefined];

    res.json(formatReservation(row, route, moto, allianceData, guideData));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/reservations/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    await db.delete(reservationsTable)
      .where(and(eq(reservationsTable.id, parseInt(req.params.id)), eq(reservationsTable.companyId, cid)));
    res.status(204).send();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /reservations/:id/payments — register a payment/advance
router.post("/reservations/:id/payments", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { amount, paymentMethodId, description, paidBy } = req.body;

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: "amount must be a positive number" });
    }

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reservation not found" });

    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
    if (!session) return res.status(400).json({ error: "NO_CASH_SESSION" });

    const amt = parseFloat(amount);

    let paymentMethodName = "Efectivo";
    if (paymentMethodId) {
      const [pm] = await db.select().from(paymentMethodsTable)
        .where(and(eq(paymentMethodsTable.id, parseInt(paymentMethodId)), eq(paymentMethodsTable.companyId, cid)));
      if (pm) paymentMethodName = pm.name;
    }

    const txDescription = description || `Anticipo reserva ${reservation.reservationCode} — ${paymentMethodName}`;

    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId: session.id,
      type: "income", category: "reservation_payment",
      description: txDescription, amount: amt,
      reservationId: id,
      paymentMethodId: paymentMethodId ? parseInt(paymentMethodId) : null,
      createdBy: paidBy || "Sistema",
    }).returning();

    await db.update(cashSessionsTable)
      .set({ totalIncome: (session.totalIncome || 0) + amt })
      .where(eq(cashSessionsTable.id, session.id));

    const newPaid = (reservation.paidAmount || 0) + amt;
    const newStatus = newPaid >= (reservation.totalPrice || 0) ? "confirmed" : reservation.status;
    const [updated] = await db.update(reservationsTable)
      .set({ paidAmount: newPaid, ...(newStatus !== reservation.status && { status: newStatus }) })
      .where(eq(reservationsTable.id, id)).returning();

    res.status(201).json({
      transaction: { ...tx, createdAt: tx.createdAt?.toISOString?.() || tx.createdAt },
      reservation: formatReservation(updated),
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /reservations/:id/payments
router.get("/reservations/:id/payments", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Not found" });

    const txs = await db.select().from(cashTransactionsTable)
      .where(and(eq(cashTransactionsTable.reservationId, id), eq(cashTransactionsTable.type, "income")))
      .orderBy(cashTransactionsTable.createdAt);

    const pmIds = [...new Set(txs.map(t => t.paymentMethodId).filter((id): id is number => id !== null))];
    const pms = pmIds.length > 0
      ? await db.select().from(paymentMethodsTable)
          .where(and(inArray(paymentMethodsTable.id, pmIds), eq(paymentMethodsTable.companyId, cid)))
      : [];
    const pmMap = Object.fromEntries(pms.map(p => [p.id, p]));

    res.json(txs.map(t => ({ ...t, createdAt: t.createdAt?.toISOString?.() || t.createdAt, paymentMethod: t.paymentMethodId ? pmMap[t.paymentMethodId] : null })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /reservations/:id/anticipos — register an advance as a cash income
router.post("/reservations/:id/anticipos", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { amount, paymentMethodId, description, paidBy } = req.body;

    if (!amount || isNaN(parseFloat(amount)) || parseFloat(amount) <= 0) {
      return res.status(400).json({ error: "amount must be a positive number" });
    }

    const amt = parseFloat(amount);

    const result = await db.transaction(async (tx) => {
      const [reservation] = await tx.select().from(reservationsTable)
        .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
      if (!reservation) return { ok: false as const, status: 404, error: "Reservation not found" };

      const [session] = await tx.select().from(cashSessionsTable)
        .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
      if (!session) return { ok: false as const, status: 400, error: "NO_CASH_SESSION" };

      let paymentMethodName = "Efectivo";
      if (paymentMethodId) {
        const [pm] = await tx.select().from(paymentMethodsTable)
          .where(and(eq(paymentMethodsTable.id, parseInt(paymentMethodId)), eq(paymentMethodsTable.companyId, cid)));
        if (pm) paymentMethodName = pm.name;
      }

      const desc = description || `Anticipo reserva ${reservation.reservationCode} — ${paymentMethodName}`;
      const parsedPaymentMethodId = paymentMethodId ? parseInt(paymentMethodId) : null;

      const [anticipo] = await tx.insert(anticiposTable).values({
        companyId: cid,
        reservationId: id,
        amount: amt,
        paymentMethodId: parsedPaymentMethodId,
        description: desc,
        paidBy: paidBy || "Operador",
      }).returning();

      const [cashTransaction] = await tx.insert(cashTransactionsTable).values({
        cashSessionId: session.id,
        type: "income",
        category: "reservation_advance",
        description: desc,
        amount: amt,
        reservationId: id,
        paymentMethodId: parsedPaymentMethodId,
        createdBy: paidBy || "Operador",
      }).returning();

      const [registeredAnticipo] = await tx.update(anticiposTable)
        .set({ cashTransactionId: cashTransaction.id })
        .where(eq(anticiposTable.id, anticipo.id))
        .returning();

      await tx.update(cashSessionsTable)
        .set({ totalIncome: sql`total_income + ${amt}` })
        .where(and(eq(cashSessionsTable.id, session.id), eq(cashSessionsTable.companyId, cid)));

      const newPaid = (reservation.paidAmount || 0) + amt;
      const newStatus = newPaid >= (reservation.totalPrice || 0) ? "confirmed" : reservation.status;
      const [updated] = await tx.update(reservationsTable)
        .set({ paidAmount: newPaid, ...(newStatus !== reservation.status && { status: newStatus }) })
        .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)))
        .returning();

      return {
        ok: true as const,
        anticipo: registeredAnticipo,
        reservation: updated,
      };
    });

    if (!result.ok) return res.status(result.status).json({ error: result.error });

    res.status(201).json({
      anticipo: {
        ...result.anticipo,
        createdAt: result.anticipo.createdAt?.toISOString?.() || result.anticipo.createdAt,
        registeredToCash: true,
      },
      reservation: formatReservation(result.reservation),
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /reservations/:id/anticipos — list anticipos for a reservation
router.get("/reservations/:id/anticipos", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Not found" });

    const anticipos = await db.select().from(anticiposTable)
      .where(and(eq(anticiposTable.reservationId, id), eq(anticiposTable.companyId, cid)))
      .orderBy(anticiposTable.createdAt);

    const pmIds = [...new Set(anticipos.map(a => a.paymentMethodId).filter((id): id is number => id !== null))];
    const pms = pmIds.length > 0
      ? await db.select().from(paymentMethodsTable)
          .where(and(inArray(paymentMethodsTable.id, pmIds), eq(paymentMethodsTable.companyId, cid)))
      : [];
    const pmMap = Object.fromEntries(pms.map(p => [p.id, p]));

    res.json(anticipos.map(a => ({
      ...a,
      createdAt: a.createdAt?.toISOString?.() || a.createdAt,
      paymentMethod: a.paymentMethodId ? pmMap[a.paymentMethodId] : null,
      registeredToCash: !!a.cashTransactionId,
    })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /reservations/:id/anticipos/:anticipoId/register-to-cash — push anticipo into the cash register
router.post("/reservations/:id/anticipos/:anticipoId/register-to-cash", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const anticipoId = parseInt(req.params.anticipoId);

    const [anticipo] = await db.select().from(anticiposTable)
      .where(and(eq(anticiposTable.id, anticipoId), eq(anticiposTable.reservationId, id), eq(anticiposTable.companyId, cid)));
    if (!anticipo) return res.status(404).json({ error: "Anticipo not found" });
    if (anticipo.cashTransactionId) return res.status(400).json({ error: "Este anticipo ya fue registrado en caja" });

    const [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));
    if (!session) return res.status(400).json({ error: "NO_CASH_SESSION" });

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reservation not found" });

    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId: session.id,
      type: "income",
      category: "reservation_advance",
      description: anticipo.description || `Anticipo reserva ${reservation.reservationCode}`,
      amount: anticipo.amount,
      reservationId: id,
      paymentMethodId: anticipo.paymentMethodId,
      createdBy: anticipo.paidBy || "Operador",
    }).returning();

    await db.update(cashSessionsTable)
      .set({ totalIncome: (session.totalIncome || 0) + anticipo.amount })
      .where(eq(cashSessionsTable.id, session.id));

    const [updated] = await db.update(anticiposTable)
      .set({ cashTransactionId: tx.id })
      .where(eq(anticiposTable.id, anticipoId)).returning();

    res.status(201).json({
      anticipo: { ...updated, createdAt: updated.createdAt?.toISOString?.() || updated.createdAt, registeredToCash: true },
      transaction: { ...tx, createdAt: tx.createdAt?.toISOString?.() || tx.createdAt },
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// POST /reservations/:id/pay-commission — pay the alliance commission for a reservation
// Body: { paidBy?, amount? (override), openCashIfClosed?, openingBalance? }
router.post("/reservations/:id/pay-commission", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { paidBy, amount: amountOverride, openCashIfClosed, openingBalance, openedBy } = req.body;

    const [reservation] = await db.select().from(reservationsTable)
      .where(and(eq(reservationsTable.id, id), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reservation not found" });
    if (!reservation.allianceId) return res.status(400).json({ error: "Esta reserva no tiene alianza asociada" });
    if ((reservation as any).commissionPaid) return res.status(400).json({ error: "La comisión ya fue pagada" });
    if (!reservation.commissionAmount || reservation.commissionAmount <= 0) return res.status(400).json({ error: "Esta reserva no tiene comisión pendiente" });

    // Resolve cash session — optionally auto-open if requested
    let [session] = await db.select().from(cashSessionsTable)
      .where(and(eq(cashSessionsTable.companyId, cid), eq(cashSessionsTable.status, "open")));

    if (!session) {
      if (!openCashIfClosed) return res.status(400).json({ error: "NO_CASH_SESSION" });
      // Open a new session automatically
      [session] = await db.insert(cashSessionsTable).values({
        companyId: cid,
        openingBalance: parseFloat(openingBalance) || 0,
        openedBy: openedBy || paidBy || "Sistema",
        status: "open",
        totalIncome: 0,
        totalExpenses: 0,
      }).returning();
    }

    const [alliance] = await db.select().from(alliancesTable)
      .where(and(eq(alliancesTable.id, reservation.allianceId), eq(alliancesTable.companyId, cid)));

    // Use override amount if provided and valid, otherwise use calculated commission
    const commissionAmt = (amountOverride !== undefined && !isNaN(parseFloat(amountOverride)) && parseFloat(amountOverride) > 0)
      ? parseFloat(amountOverride)
      : reservation.commissionAmount;

    const [tx] = await db.insert(cashTransactionsTable).values({
      cashSessionId: session.id,
      type: "expense",
      category: "alliance_commission",
      description: `Comisión ${alliance?.name || "alianza"} — Reserva ${reservation.reservationCode}`,
      amount: commissionAmt,
      reservationId: id,
      allianceId: reservation.allianceId,
      commissionAmount: commissionAmt,
      createdBy: paidBy || "Sistema",
    }).returning();

    await db.update(cashSessionsTable)
      .set({ totalExpenses: (session.totalExpenses || 0) + commissionAmt })
      .where(eq(cashSessionsTable.id, session.id));

    const [updated] = await db.update(reservationsTable)
      .set({ commissionPaid: true, commissionPaidAt: new Date() } as any)
      .where(eq(reservationsTable.id, id)).returning();

    const [route] = await db.select().from(tourRoutesTable).where(eq(tourRoutesTable.id, updated.tourRouteId));
    const [moto] = updated.motoId ? await db.select().from(motosTable).where(eq(motosTable.id, updated.motoId)) : [undefined];

    res.status(201).json({
      transaction: { ...tx, createdAt: tx.createdAt?.toISOString?.() || tx.createdAt },
      reservation: formatReservation(updated, route, moto, alliance),
      session: { ...session, openedAt: session.openedAt?.toISOString?.() },
    });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
