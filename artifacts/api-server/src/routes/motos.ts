import { Router } from "express";
import { db, motosTable, reservationsTable } from "@workspace/db";
import { eq, and, ne, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// Must stay BEFORE /motos/:id
router.get("/motos/availability", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { date, startTime, durationMinutes, excludeReservationId } = req.query as Record<string, string>;
    if (!date || !startTime || !durationMinutes) {
      return res.status(400).json({ error: "date, startTime, and durationMinutes are required" });
    }
    const dur = parseInt(durationMinutes);
    const [h, m] = startTime.split(":").map(Number);
    const total = h * 60 + m + dur;
    const endTime = `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

    const allMotos = await db.select().from(motosTable)
      .where(and(eq(motosTable.companyId, cid), ne(motosTable.status, "retired")))
      .orderBy(motosTable.name);

    const conditions: any[] = [
      eq(reservationsTable.companyId, cid),
      eq(reservationsTable.date, date),
      ne(reservationsTable.status, "cancelled"),
      sql`${reservationsTable.startTime} < ${endTime}`,
      sql`${reservationsTable.endTime} > ${startTime}`,
    ];
    if (excludeReservationId && !isNaN(parseInt(excludeReservationId))) {
      conditions.push(ne(reservationsTable.id, parseInt(excludeReservationId)));
    }
    const conflicting = await db.select({ motoId: reservationsTable.motoId })
      .from(reservationsTable).where(and(...conditions));
    const busyMotoIds = new Set(conflicting.map(r => r.motoId).filter(Boolean));

    res.json(allMotos.map(m => ({
      ...m, createdAt: m.createdAt?.toISOString?.() || m.createdAt,
      available: m.status === "available" && !busyMotoIds.has(m.id),
      busyReason: busyMotoIds.has(m.id) ? "reserved" : m.status !== "available" ? m.status : null,
    })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/motos", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(motosTable)
      .where(eq(motosTable.companyId, cid)).orderBy(motosTable.name);
    res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), available: r.status === "available" })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/motos", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, plate, brand, model, year, color, status, notes } = req.body;
    const [row] = await db.insert(motosTable).values({
      companyId: cid, name, plate, brand, model, year, color, status: status || "available", notes,
    }).returning();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString(), available: row.status === "available" });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/motos/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [row] = await db.select().from(motosTable)
      .where(and(eq(motosTable.id, parseInt(req.params.id)), eq(motosTable.companyId, cid)));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), available: row.status === "available" });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/motos/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, plate, brand, model, year, color, status, notes } = req.body;
    const [row] = await db.update(motosTable).set({ name, plate, brand, model, year, color, status, notes })
      .where(and(eq(motosTable.id, parseInt(req.params.id)), eq(motosTable.companyId, cid))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), available: row.status === "available" });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/motos/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    await db.delete(motosTable)
      .where(and(eq(motosTable.id, parseInt(req.params.id)), eq(motosTable.companyId, cid)));
    res.status(204).send();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
