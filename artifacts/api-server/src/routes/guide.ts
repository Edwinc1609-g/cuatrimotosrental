import { Router } from "express";
import { db } from "@workspace/db";
import {
  alliancesTable,
  maintenanceRecordsTable,
  motosTable,
  reservationPassengersTable,
  reservationsTable,
  tourRoutesTable,
  usersTable,
} from "@workspace/db/schema";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { requireAuth, requireGuide } from "../middleware/auth";

const router = Router();

const MAINTENANCE_TYPES = ["preventive", "corrective", "inspection"] as const;
const MAINTENANCE_STATUSES = ["pending", "in_progress", "completed"] as const;
const MAINTENANCE_PRIORITIES = ["low", "medium", "high", "urgent"] as const;

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === "string" && allowed.includes(value as T);
}

function formatMaintenanceRecord(record: any, moto: any) {
  return {
    ...record,
    createdAt: record.createdAt?.toISOString?.() || record.createdAt,
    updatedAt: record.updatedAt?.toISOString?.() || record.updatedAt,
    moto,
  };
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

router.get("/guide/calendar", requireAuth, requireGuide, async (req, res) => {
  try {
    const companyId = req.auth!.companyId;
    const { startDate, endDate } = req.query;
    if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) {
      return res.status(400).json({ error: "A valid startDate and endDate are required" });
    }

    const reservations = await db.select().from(reservationsTable).where(and(
      eq(reservationsTable.companyId, companyId),
      gte(reservationsTable.date, startDate),
      lte(reservationsTable.date, endDate),
    )).orderBy(asc(reservationsTable.date), asc(reservationsTable.startTime));
    if (reservations.length === 0) return res.json([]);

    const routeIds = [...new Set(reservations.map(reservation => reservation.tourRouteId))];
    const motoIds = [...new Set(reservations.map(reservation => reservation.motoId).filter((id): id is number => id !== null))];
    const guideIds = [...new Set(reservations.map(reservation => reservation.guideId).filter((id): id is number => id !== null))];
    const allianceIds = [...new Set(reservations.map(reservation => reservation.allianceId).filter((id): id is number => id !== null))];
    const reservationIds = reservations.map(reservation => reservation.id);

    const [routes, motos, guides, alliances, passengers] = await Promise.all([
      db.select({
        id: tourRoutesTable.id,
        name: tourRoutesTable.name,
        description: tourRoutesTable.description,
        durationMinutes: tourRoutesTable.durationMinutes,
        difficulty: tourRoutesTable.difficulty,
        maxPassengers: tourRoutesTable.maxPassengers,
      }).from(tourRoutesTable).where(and(
        eq(tourRoutesTable.companyId, companyId),
        inArray(tourRoutesTable.id, routeIds),
      )),
      motoIds.length
        ? db.select({
          id: motosTable.id,
          name: motosTable.name,
          plate: motosTable.plate,
          brand: motosTable.brand,
          model: motosTable.model,
          year: motosTable.year,
          color: motosTable.color,
          status: motosTable.status,
          notes: motosTable.notes,
        }).from(motosTable).where(and(
          eq(motosTable.companyId, companyId),
          inArray(motosTable.id, motoIds),
        ))
        : Promise.resolve([]),
      guideIds.length
        ? db.select({
          id: usersTable.id,
          name: usersTable.name,
          email: usersTable.email,
        }).from(usersTable).where(and(
          eq(usersTable.companyId, companyId),
          inArray(usersTable.id, guideIds),
        ))
        : Promise.resolve([]),
      allianceIds.length
        ? db.select({
          id: alliancesTable.id,
          name: alliancesTable.name,
          type: alliancesTable.type,
          contactName: alliancesTable.contactName,
          contactEmail: alliancesTable.contactEmail,
          contactPhone: alliancesTable.contactPhone,
          notes: alliancesTable.notes,
        }).from(alliancesTable).where(and(
          eq(alliancesTable.companyId, companyId),
          inArray(alliancesTable.id, allianceIds),
        ))
        : Promise.resolve([]),
      db.select({
        id: reservationPassengersTable.id,
        reservationId: reservationPassengersTable.reservationId,
        name: reservationPassengersTable.name,
        documentType: reservationPassengersTable.documentType,
        documentNumber: reservationPassengersTable.documentNumber,
        birthDate: reservationPassengersTable.birthDate,
        phone: reservationPassengersTable.phone,
        emergencyContact: reservationPassengersTable.emergencyContact,
        emergencyPhone: reservationPassengersTable.emergencyPhone,
      }).from(reservationPassengersTable)
        .where(inArray(reservationPassengersTable.reservationId, reservationIds))
        .orderBy(asc(reservationPassengersTable.id)),
    ]);

    const routeById = new Map(routes.map(route => [route.id, route]));
    const motoById = new Map(motos.map(moto => [moto.id, moto]));
    const guideById = new Map(guides.map(guide => [guide.id, guide]));
    const allianceById = new Map(alliances.map(alliance => [alliance.id, alliance]));
    const passengersByReservation = new Map<number, typeof passengers>();
    for (const passenger of passengers) {
      const current = passengersByReservation.get(passenger.reservationId) ?? [];
      current.push(passenger);
      passengersByReservation.set(passenger.reservationId, current);
    }

    return res.json(reservations.map(reservation => ({
      id: reservation.id,
      reservationCode: reservation.reservationCode,
      clientName: reservation.clientName,
      clientEmail: reservation.clientEmail,
      clientPhone: reservation.clientPhone,
      date: reservation.date,
      startTime: reservation.startTime,
      endTime: reservation.endTime,
      numPassengers: reservation.numPassengers,
      totalPrice: reservation.totalPrice,
      paidAmount: reservation.paidAmount,
      pendingAmount: reservation.totalPrice - reservation.paidAmount,
      status: reservation.status,
      notes: reservation.notes,
      route: routeById.get(reservation.tourRouteId) ?? null,
      moto: reservation.motoId ? motoById.get(reservation.motoId) ?? null : null,
      guide: reservation.guideId ? guideById.get(reservation.guideId) ?? null : null,
      alliance: reservation.allianceId ? allianceById.get(reservation.allianceId) ?? null : null,
      passengers: passengersByReservation.get(reservation.id) ?? [],
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/guide/motos", requireAuth, requireGuide, async (req, res) => {
  try {
    const motos = await db.select({
      id: motosTable.id,
      name: motosTable.name,
      plate: motosTable.plate,
      status: motosTable.status,
    }).from(motosTable)
      .where(eq(motosTable.companyId, req.auth!.companyId))
      .orderBy(asc(motosTable.name));

    return res.json(motos);
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/guide/maintenance", requireAuth, requireGuide, async (req, res) => {
  try {
    const companyId = req.auth!.companyId;
    const motos = await db.select({
      id: motosTable.id,
      name: motosTable.name,
      plate: motosTable.plate,
      status: motosTable.status,
    }).from(motosTable).where(eq(motosTable.companyId, companyId));
    if (motos.length === 0) return res.json([]);

    const motoIds = motos.map(moto => moto.id);
    const records = await db.select().from(maintenanceRecordsTable)
      .where(inArray(maintenanceRecordsTable.motoId, motoIds))
      .orderBy(asc(maintenanceRecordsTable.createdAt));
    const motoById = new Map(motos.map(moto => [moto.id, moto]));

    return res.json(records.map(record => formatMaintenanceRecord(record, motoById.get(record.motoId))));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/guide/maintenance", requireAuth, requireGuide, async (req, res) => {
  try {
    const companyId = req.auth!.companyId;
    const {
      motoId,
      type,
      title,
      description,
      status,
      priority,
      cost,
      scheduledDate,
      technicianName,
      notes,
    } = req.body;
    const parsedMotoId = Number(motoId);

    if (!Number.isInteger(parsedMotoId) || parsedMotoId <= 0) {
      return res.status(400).json({ error: "A valid motoId is required" });
    }
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "title is required" });
    }
    if (!isOneOf(type, MAINTENANCE_TYPES)) {
      return res.status(400).json({ error: "Invalid maintenance type" });
    }
    if (!isOneOf(status, MAINTENANCE_STATUSES)) {
      return res.status(400).json({ error: "Invalid maintenance status" });
    }
    if (!isOneOf(priority, MAINTENANCE_PRIORITIES)) {
      return res.status(400).json({ error: "Invalid maintenance priority" });
    }

    const [moto] = await db.select({
      id: motosTable.id,
      name: motosTable.name,
      plate: motosTable.plate,
      status: motosTable.status,
    }).from(motosTable).where(and(
      eq(motosTable.id, parsedMotoId),
      eq(motosTable.companyId, companyId),
    ));
    if (!moto) return res.status(404).json({ error: "Moto not found" });

    const parsedCost = cost === undefined || cost === null || cost === "" ? undefined : Number(cost);
    if (parsedCost !== undefined && (!Number.isFinite(parsedCost) || parsedCost < 0)) {
      return res.status(400).json({ error: "Invalid maintenance cost" });
    }

    const [record] = await db.insert(maintenanceRecordsTable).values({
      motoId: parsedMotoId,
      type,
      title: title.trim(),
      description: typeof description === "string" && description.trim() ? description.trim() : null,
      status,
      priority,
      cost: parsedCost,
      scheduledDate: typeof scheduledDate === "string" && scheduledDate ? scheduledDate : null,
      completedDate: status === "completed" ? new Date().toISOString().slice(0, 10) : null,
      technicianName: typeof technicianName === "string" && technicianName.trim() ? technicianName.trim() : null,
      notes: typeof notes === "string" && notes.trim() ? notes.trim() : null,
    }).returning();

    return res.status(201).json(formatMaintenanceRecord(record, moto));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/guide/maintenance/:id", requireAuth, requireGuide, async (req, res) => {
  try {
    const companyId = req.auth!.companyId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "A valid maintenance record id is required" });
    }

    const [existing] = await db.select().from(maintenanceRecordsTable)
      .where(eq(maintenanceRecordsTable.id, id));
    if (!existing) return res.status(404).json({ error: "Maintenance record not found" });

    const [moto] = await db.select({
      id: motosTable.id,
      name: motosTable.name,
      plate: motosTable.plate,
      status: motosTable.status,
    }).from(motosTable).where(and(
      eq(motosTable.id, existing.motoId),
      eq(motosTable.companyId, companyId),
    ));
    if (!moto) return res.status(404).json({ error: "Maintenance record not found" });

    const {
      type,
      title,
      description,
      status,
      priority,
      cost,
      scheduledDate,
      technicianName,
      notes,
    } = req.body;
    const updates: Partial<typeof maintenanceRecordsTable.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (type !== undefined) {
      if (!isOneOf(type, MAINTENANCE_TYPES)) return res.status(400).json({ error: "Invalid maintenance type" });
      updates.type = type;
    }
    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) return res.status(400).json({ error: "title cannot be empty" });
      updates.title = title.trim();
    }
    if (description !== undefined) {
      updates.description = typeof description === "string" && description.trim() ? description.trim() : null;
    }
    if (status !== undefined) {
      if (!isOneOf(status, MAINTENANCE_STATUSES)) return res.status(400).json({ error: "Invalid maintenance status" });
      updates.status = status;
      updates.completedDate = status === "completed" ? new Date().toISOString().slice(0, 10) : null;
    }
    if (priority !== undefined) {
      if (!isOneOf(priority, MAINTENANCE_PRIORITIES)) return res.status(400).json({ error: "Invalid maintenance priority" });
      updates.priority = priority;
    }
    if (cost !== undefined) {
      const parsedCost = cost === null || cost === "" ? null : Number(cost);
      if (parsedCost !== null && (!Number.isFinite(parsedCost) || parsedCost < 0)) {
        return res.status(400).json({ error: "Invalid maintenance cost" });
      }
      updates.cost = parsedCost;
    }
    if (scheduledDate !== undefined) {
      updates.scheduledDate = typeof scheduledDate === "string" && scheduledDate ? scheduledDate : null;
    }
    if (technicianName !== undefined) {
      updates.technicianName = typeof technicianName === "string" && technicianName.trim() ? technicianName.trim() : null;
    }
    if (notes !== undefined) {
      updates.notes = typeof notes === "string" && notes.trim() ? notes.trim() : null;
    }

    const [record] = await db.update(maintenanceRecordsTable)
      .set(updates)
      .where(eq(maintenanceRecordsTable.id, id))
      .returning();

    return res.json(formatMaintenanceRecord(record, moto));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
