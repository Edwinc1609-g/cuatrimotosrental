import { Router } from "express";
import { db, companiesTable, usersTable, tourRoutesTable, motosTable, alliancesTable, paymentMethodsTable, businessSettingsTable, reservationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

const MIGRATION_SECRET = "qt-migrate-2026-4aventuras";

router.post("/admin/migrate-from-dev", async (req, res) => {
  const { secret } = req.body || {};
  if (secret !== MIGRATION_SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  try {
    // Check if already migrated
    const existing = await db.select().from(companiesTable).where(eq(companiesTable.code, "4AVENTURAS"));
    if (existing.length > 0) {
      return res.json({ ok: true, message: "Ya migrado — empresa 4AVENTURAS ya existe", companyId: existing[0].id });
    }

    // 1. Create company
    const trialEndsAt = new Date("2027-01-01T00:00:00.000Z");
    const [company] = await db.insert(companiesTable).values({
      code: "4AVENTURAS",
      name: "4 Aventuras Cocorna",
      trialEndsAt,
      active: true,
    }).returning();

    const cid = company.id;

    // 2. Create admin user (same password hash as dev)
    await db.insert(usersTable).values({
      companyId: cid,
      name: "Edwin Cardenas",
      email: "cardenasedwin1609@gmail.com",
      passwordHash: "$2b$10$/zBAjFE4rhq2lcgKCRp07O5MkKBt0f9be02B12v3Sjcprz8WxF6V6",
      role: "admin",
      active: true,
    });

    // 3. Create payment methods
    const [pm1] = await db.insert(paymentMethodsTable).values({ companyId: cid, name: "Efectivo", type: "cash", icon: "wallet", active: true }).returning();
    const [pm2] = await db.insert(paymentMethodsTable).values({ companyId: cid, name: "Transferencia", type: "transfer", icon: "wallet", active: true }).returning();

    // 4. Create routes (devId → newId map)
    const [r4] = await db.insert(tourRoutesTable).values({ companyId: cid, name: "Ruta Test Sierra", description: "Ruta de prueba", durationMinutes: 60, basePrice: 75000, difficulty: "medium", maxPassengers: 8, active: true }).returning();
    const [r5] = await db.insert(tourRoutesTable).values({ companyId: cid, name: "ruta 1", durationMinutes: 90, basePrice: 167000, difficulty: "easy", maxPassengers: 2, active: true }).returning();
    const [r6] = await db.insert(tourRoutesTable).values({ companyId: cid, name: "ruta 2", durationMinutes: 150, basePrice: 237000, difficulty: "easy", maxPassengers: 2, active: true }).returning();
    const [r7] = await db.insert(tourRoutesTable).values({ companyId: cid, name: "ruta 3", durationMinutes: 540, basePrice: 560000, difficulty: "easy", maxPassengers: 2, active: true }).returning();
    const routeMap: Record<number, number> = { 4: r4.id, 5: r5.id, 6: r6.id, 7: r7.id };

    // 5. Create motos (devId → newId map)
    const [m16] = await db.insert(motosTable).values({ companyId: cid, name: "Moto Test 1", plate: "ABC-123", brand: "Honda", model: "CRF", year: 0, color: "rojo", status: "active" }).returning();
    const [m17] = await db.insert(motosTable).values({ companyId: cid, name: "moto 1", plate: "wqdlkf", brand: "HIGHPER", model: "2025", year: 0, status: "available" }).returning();
    const [m18] = await db.insert(motosTable).values({ companyId: cid, name: "moto 2", plate: "jkasdnaf", brand: "HIGHPER", model: "2025", year: 0, status: "available" }).returning();
    const [m19] = await db.insert(motosTable).values({ companyId: cid, name: "moto 3", plate: "sdfkjnaj", brand: "HIGHPER", model: "2025", year: 0, status: "available" }).returning();
    const motoMap: Record<number, number> = { 16: m16.id, 17: m17.id, 18: m18.id, 19: m19.id };

    // 6. Create alliance (devId → newId map)
    const [a1] = await db.insert(alliancesTable).values({ companyId: cid, name: "Viajes edwin", type: "agency", contactName: "Edwin Cardenas", contactEmail: "cardenasedwin1609@gmail.com", contactPhone: "4924940288042", commissionPercent: 15, active: true }).returning();
    const allianceMap: Record<number, number> = { 1: a1.id };

    // 7. Business settings
    await db.insert(businessSettingsTable).values({ companyId: cid, name: "Mi Empresa", colorNoPago: "#ef4444", colorAnticipo: "#f59e0b", colorPagado: "#22c55e" });

    // 8. Reservations
    const resData = [
      { devRouteId: 4, devMotoId: 16, devAllianceId: null, code: "QTMN6ZSDUO", clientName: "Titular de Prueba", clientPhone: "3001234567", date: "2026-03-30", startTime: "10:00", endTime: "11:00", numPassengers: 2, totalPrice: 150000, paidAmount: 50000, commissionAmount: 0, status: "confirmed" },
      { devRouteId: 5, devMotoId: 17, devAllianceId: 1, code: "QTMN70HD62", clientName: "BIBIANA VIDALES", clientPhone: "9573953750", date: "2026-03-31", startTime: "10:00", endTime: "11:30", numPassengers: 2, totalPrice: 167000, paidAmount: 50000, commissionAmount: 25050, status: "confirmed" },
      { devRouteId: 5, devMotoId: 18, devAllianceId: null, code: "QTMN70PE3K", clientName: "hola wdidn", date: "2026-03-30", startTime: "10:00", endTime: "11:30", numPassengers: 2, totalPrice: 167000, paidAmount: 70000, commissionAmount: 0, status: "confirmed" },
      { devRouteId: 5, devMotoId: 18, devAllianceId: null, code: "QTMN70Y909", clientName: "Nombre Modificado Test", clientPhone: "ew32342", date: "2026-03-29", startTime: "10:00", endTime: "11:30", numPassengers: 2, totalPrice: 167000, paidAmount: 0, commissionAmount: 0, status: "confirmed" },
      { devRouteId: 5, devMotoId: 19, devAllianceId: null, code: "QTMN711807", clientName: "lksdnlsnfd", date: "2026-03-30", startTime: "10:00", endTime: "11:30", numPassengers: 2, totalPrice: 167000, paidAmount: 0, commissionAmount: 0, status: "confirmed" },
      { devRouteId: 5, devMotoId: 17, devAllianceId: null, code: "QTMN73U6WV", clientName: "Sofia giraldo", clientPhone: "948095205", date: "2026-03-30", startTime: "10:00", endTime: "11:30", numPassengers: 1, totalPrice: 167000, paidAmount: 0, commissionAmount: 0, status: "confirmed" },
      { devRouteId: 5, devMotoId: 17, devAllianceId: null, code: "QTMN73W17Y", clientName: "oscar camacho", clientPhone: "23948424", date: "2026-03-30", startTime: "13:00", endTime: "14:30", numPassengers: 2, totalPrice: 167000, paidAmount: 0, commissionAmount: 0, status: "confirmed" },
      { devRouteId: 5, devMotoId: 18, devAllianceId: null, code: "QTMN73X6O1", clientName: "leidy", clientPhone: "342o85523", date: "2026-04-15", startTime: "16:00", endTime: "17:30", numPassengers: 2, totalPrice: 167000, paidAmount: 0, commissionAmount: 0, status: "confirmed" },
    ];

    for (const r of resData) {
      await db.insert(reservationsTable).values({
        companyId: cid,
        reservationCode: r.code,
        clientName: r.clientName,
        clientPhone: r.clientPhone || null,
        tourRouteId: routeMap[r.devRouteId],
        motoId: motoMap[r.devMotoId],
        allianceId: r.devAllianceId ? allianceMap[r.devAllianceId] : null,
        date: r.date,
        startTime: r.startTime,
        endTime: r.endTime,
        numPassengers: r.numPassengers,
        totalPrice: r.totalPrice,
        paidAmount: r.paidAmount,
        commissionAmount: r.commissionAmount,
        status: r.status as any,
      });
    }

    return res.json({
      ok: true,
      message: "Migración completada exitosamente",
      companyId: cid,
      created: {
        company: "4 Aventuras Cocorna (4AVENTURAS)",
        adminUser: "cardenasedwin1609@gmail.com",
        routes: 4,
        motos: 4,
        alliances: 1,
        paymentMethods: 2,
        reservations: resData.length,
      }
    });

  } catch (err: any) {
    console.error("Migration error:", err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
