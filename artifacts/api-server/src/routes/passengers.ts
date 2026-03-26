import { Router } from "express";
import { db } from "@workspace/db";
import { reservationPassengersTable, reservationsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import { upsertClient } from "./clients";

const router = Router();

router.get("/reservations/:id/passengers", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rid = parseInt(req.params.id);

    const [reservation] = await db.select({ id: reservationsTable.id })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.id, rid), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reserva no encontrada" });

    const passengers = await db.select()
      .from(reservationPassengersTable)
      .where(eq(reservationPassengersTable.reservationId, rid));

    res.json(passengers);
  } catch (err) {
    res.status(500).json({ error: "Error al obtener pasajeros" });
  }
});

router.post("/reservations/:id/passengers", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rid = parseInt(req.params.id);

    const [reservation] = await db.select({ id: reservationsTable.id })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.id, rid), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reserva no encontrada" });

    const { name, documentType, documentNumber, birthDate, phone, emergencyContact, emergencyPhone } = req.body;
    if (!name) return res.status(400).json({ error: "El nombre es requerido" });

    const [passenger] = await db.insert(reservationPassengersTable).values({
      reservationId: rid,
      name,
      documentType: documentType || "cedula",
      documentNumber: documentNumber || null,
      birthDate: birthDate || null,
      phone: phone || null,
      emergencyContact: emergencyContact || null,
      emergencyPhone: emergencyPhone || null,
    }).returning();

    // Auto-register passenger as client (dedup by documentNumber → phone)
    const [res2] = await db.select({ companyId: reservationsTable.companyId })
      .from(reservationsTable).where(eq(reservationsTable.id, rid));
    if (res2) {
      upsertClient(res2.companyId, {
        name, phone, email: null, documentType, documentNumber, birthDate, emergencyContact, emergencyPhone,
      }).catch(() => {});
    }

    res.status(201).json(passenger);
  } catch (err) {
    res.status(500).json({ error: "Error al agregar pasajero" });
  }
});

router.put("/reservations/:id/passengers/:pid", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rid = parseInt(req.params.id);
    const pid = parseInt(req.params.pid);

    const [reservation] = await db.select({ id: reservationsTable.id })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.id, rid), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reserva no encontrada" });

    const { name, documentType, documentNumber, birthDate, phone, emergencyContact, emergencyPhone } = req.body;

    const [updated] = await db.update(reservationPassengersTable).set({
      ...(name && { name }),
      ...(documentType && { documentType }),
      ...(documentNumber !== undefined && { documentNumber }),
      ...(birthDate !== undefined && { birthDate }),
      ...(phone !== undefined && { phone }),
      ...(emergencyContact !== undefined && { emergencyContact }),
      ...(emergencyPhone !== undefined && { emergencyPhone }),
    }).where(and(
      eq(reservationPassengersTable.id, pid),
      eq(reservationPassengersTable.reservationId, rid)
    )).returning();

    if (!updated) return res.status(404).json({ error: "Pasajero no encontrado" });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Error al actualizar pasajero" });
  }
});

router.delete("/reservations/:id/passengers/:pid", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rid = parseInt(req.params.id);
    const pid = parseInt(req.params.pid);

    const [reservation] = await db.select({ id: reservationsTable.id })
      .from(reservationsTable)
      .where(and(eq(reservationsTable.id, rid), eq(reservationsTable.companyId, cid)));
    if (!reservation) return res.status(404).json({ error: "Reserva no encontrada" });

    await db.delete(reservationPassengersTable).where(and(
      eq(reservationPassengersTable.id, pid),
      eq(reservationPassengersTable.reservationId, rid)
    ));

    res.status(204).send();
  } catch (err) {
    res.status(500).json({ error: "Error al eliminar pasajero" });
  }
});

export default router;
