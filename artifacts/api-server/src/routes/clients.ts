import { Router } from "express";
import { db } from "@workspace/db";
import { clientsTable, reservationsTable, reservationPassengersTable } from "@workspace/db/schema";
import { eq, and, or, ilike, desc, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// ── Upsert helper (exported for use in other routes) ─────────────
export async function upsertClient(companyId: number, data: {
  name: string;
  phone?: string | null;
  email?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  birthDate?: string | null;
  emergencyContact?: string | null;
  emergencyPhone?: string | null;
}): Promise<number | null> {
  try {
    // 1. Match by documentNumber (strongest dedup)
    if (data.documentNumber?.trim()) {
      const existing = await db
        .select({ id: clientsTable.id })
        .from(clientsTable)
        .where(and(
          eq(clientsTable.companyId, companyId),
          eq(clientsTable.documentNumber, data.documentNumber.trim()),
        ))
        .limit(1);

      if (existing[0]) {
        await db.update(clientsTable).set({
          name: data.name,
          ...(data.phone && { phone: data.phone }),
          ...(data.email && { email: data.email }),
          ...(data.documentType && { documentType: data.documentType }),
          ...(data.birthDate && { birthDate: data.birthDate }),
          ...(data.emergencyContact && { emergencyContact: data.emergencyContact }),
          ...(data.emergencyPhone && { emergencyPhone: data.emergencyPhone }),
          updatedAt: new Date(),
        }).where(eq(clientsTable.id, existing[0].id));
        return existing[0].id;
      }
    }

    // 2. Match by phone (secondary dedup)
    if (data.phone?.trim()) {
      const existing = await db
        .select({ id: clientsTable.id })
        .from(clientsTable)
        .where(and(
          eq(clientsTable.companyId, companyId),
          eq(clientsTable.phone, data.phone.trim()),
        ))
        .limit(1);

      if (existing[0]) {
        await db.update(clientsTable).set({
          name: data.name,
          ...(data.documentNumber?.trim() && { documentNumber: data.documentNumber.trim() }),
          ...(data.documentType && { documentType: data.documentType }),
          ...(data.email && { email: data.email }),
          ...(data.birthDate && { birthDate: data.birthDate }),
          ...(data.emergencyContact && { emergencyContact: data.emergencyContact }),
          ...(data.emergencyPhone && { emergencyPhone: data.emergencyPhone }),
          updatedAt: new Date(),
        }).where(eq(clientsTable.id, existing[0].id));
        return existing[0].id;
      }
    }

    // 3. Match by email (tertiary dedup)
    if (data.email?.trim()) {
      const existing = await db
        .select({ id: clientsTable.id })
        .from(clientsTable)
        .where(and(
          eq(clientsTable.companyId, companyId),
          eq(clientsTable.email, data.email.trim().toLowerCase()),
        ))
        .limit(1);

      if (existing[0]) {
        await db.update(clientsTable).set({
          name: data.name,
          ...(data.phone?.trim() && { phone: data.phone.trim() }),
          ...(data.documentNumber?.trim() && { documentNumber: data.documentNumber.trim() }),
          ...(data.documentType && { documentType: data.documentType }),
          ...(data.birthDate && { birthDate: data.birthDate }),
          ...(data.emergencyContact && { emergencyContact: data.emergencyContact }),
          ...(data.emergencyPhone && { emergencyPhone: data.emergencyPhone }),
          updatedAt: new Date(),
        }).where(eq(clientsTable.id, existing[0].id));
        return existing[0].id;
      }
    }

    // 4. Create new client
    const [newClient] = await db.insert(clientsTable).values({
      companyId,
      name: data.name,
      phone: data.phone?.trim() || null,
      email: data.email?.trim().toLowerCase() || null,
      documentType: data.documentType || "cedula",
      documentNumber: data.documentNumber?.trim() || null,
      birthDate: data.birthDate || null,
      emergencyContact: data.emergencyContact?.trim() || null,
      emergencyPhone: data.emergencyPhone?.trim() || null,
    }).returning({ id: clientsTable.id });

    return newClient.id;
  } catch (error) {
    throw error;
  }
}

// ── GET /clients ──────────────────────────────────────────────────
router.get("/clients", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const search = (req.query.search as string) || "";

    const rows = await db
      .select({
        id: clientsTable.id,
        name: clientsTable.name,
        email: clientsTable.email,
        phone: clientsTable.phone,
        documentType: clientsTable.documentType,
        documentNumber: clientsTable.documentNumber,
        birthDate: clientsTable.birthDate,
        emergencyContact: clientsTable.emergencyContact,
        emergencyPhone: clientsTable.emergencyPhone,
        notes: clientsTable.notes,
        createdAt: clientsTable.createdAt,
        updatedAt: clientsTable.updatedAt,
      })
      .from(clientsTable)
      .where(and(
        eq(clientsTable.companyId, cid),
        search ? or(
          ilike(clientsTable.name, `%${search}%`),
          ilike(clientsTable.phone, `%${search}%`),
          ilike(clientsTable.documentNumber, `%${search}%`),
          ilike(clientsTable.email, `%${search}%`),
        ) : undefined,
      ))
      .orderBy(desc(clientsTable.updatedAt));

    // Count reservations per client (by phone match on titular OR documentNumber on passengers)
    const withCounts = await Promise.all(rows.map(async (client) => {
      const conditions = [];
      if (client.phone) conditions.push(eq(reservationsTable.clientPhone, client.phone));
      const reservationCount = conditions.length
        ? await db.select({ count: sql<number>`count(*)` }).from(reservationsTable)
            .where(and(eq(reservationsTable.companyId, cid), ...conditions))
        : [{ count: 0 }];

      const passengerCount = client.documentNumber
        ? await db.select({ count: sql<number>`count(distinct ${reservationPassengersTable.reservationId})` })
            .from(reservationPassengersTable)
            .where(eq(reservationPassengersTable.documentNumber, client.documentNumber))
        : [{ count: 0 }];

      const totalTours = Math.max(Number(reservationCount[0]?.count || 0), Number(passengerCount[0]?.count || 0));
      return { ...client, totalTours };
    }));

    res.json(withCounts);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: "Error al listar clientes" });
  }
});

// ── GET /clients/:id ──────────────────────────────────────────────
router.get("/clients/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);

    const [client] = await db.select().from(clientsTable)
      .where(and(eq(clientsTable.id, id), eq(clientsTable.companyId, cid)));

    if (!client) return res.status(404).json({ error: "Cliente no encontrado" });

    // Reservations where client is titular (match by phone)
    const reservations = client.phone
      ? await db.select().from(reservationsTable)
          .where(and(
            eq(reservationsTable.companyId, cid),
            eq(reservationsTable.clientPhone, client.phone),
          ))
          .orderBy(desc(reservationsTable.date))
          .limit(20)
      : [];

    // Reservations where client was a passenger (match by documentNumber)
    const asPassenger = client.documentNumber
      ? await db.select({
            reservationId: reservationPassengersTable.reservationId,
          })
          .from(reservationPassengersTable)
          .where(eq(reservationPassengersTable.documentNumber, client.documentNumber))
      : [];

    res.json({ ...client, reservations, asPassengerInReservationIds: asPassenger.map(p => p.reservationId) });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: "Error al obtener cliente" });
  }
});

// ── POST /clients ─────────────────────────────────────────────────
router.post("/clients", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, email, phone, documentType, documentNumber, birthDate, emergencyContact, emergencyPhone, notes } = req.body;

    if (!name?.trim()) return res.status(400).json({ error: "El nombre es requerido" });

    const clientId = await upsertClient(cid, { name, phone, email, documentType, documentNumber, birthDate, emergencyContact, emergencyPhone });
    if (notes && clientId) {
      await db.update(clientsTable).set({ notes }).where(eq(clientsTable.id, clientId));
    }
    const [client] = await db.select().from(clientsTable).where(eq(clientsTable.id, clientId!));
    res.status(201).json(client);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: "Error al crear cliente" });
  }
});

// ── PUT /clients/:id ──────────────────────────────────────────────
router.put("/clients/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { name, email, phone, documentType, documentNumber, birthDate, emergencyContact, emergencyPhone, notes } = req.body;

    const [existing] = await db.select({ id: clientsTable.id })
      .from(clientsTable).where(and(eq(clientsTable.id, id), eq(clientsTable.companyId, cid)));
    if (!existing) return res.status(404).json({ error: "Cliente no encontrado" });

    const [updated] = await db.update(clientsTable).set({
      ...(name !== undefined && { name }),
      ...(email !== undefined && { email }),
      ...(phone !== undefined && { phone }),
      ...(documentType !== undefined && { documentType }),
      ...(documentNumber !== undefined && { documentNumber }),
      ...(birthDate !== undefined && { birthDate }),
      ...(emergencyContact !== undefined && { emergencyContact }),
      ...(emergencyPhone !== undefined && { emergencyPhone }),
      ...(notes !== undefined && { notes }),
      updatedAt: new Date(),
    }).where(eq(clientsTable.id, id)).returning();

    res.json(updated);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: "Error al actualizar cliente" });
  }
});

// ── DELETE /clients/:id ───────────────────────────────────────────
router.delete("/clients/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);

    const [existing] = await db.select({ id: clientsTable.id })
      .from(clientsTable).where(and(eq(clientsTable.id, id), eq(clientsTable.companyId, cid)));
    if (!existing) return res.status(404).json({ error: "Cliente no encontrado" });

    await db.delete(clientsTable).where(eq(clientsTable.id, id));
    res.json({ ok: true });
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: "Error al eliminar cliente" });
  }
});

export default router;
