import { Router } from "express";
import { db, maintenanceRecordsTable, motosTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

function fmtRecord(r: any, moto?: any) {
  return {
    ...r,
    createdAt: r.createdAt?.toISOString?.() || r.createdAt,
    updatedAt: r.updatedAt?.toISOString?.() || r.updatedAt,
    moto: moto ? { ...moto, createdAt: moto.createdAt?.toISOString?.(), available: moto.status === "available" } : undefined,
  };
}

router.get("/maintenance", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { motoId, status } = req.query as Record<string, string>;
    // Get motos for this company only
    const companyMotos = await db.select().from(motosTable).where(eq(motosTable.companyId, cid));
    const motoIds = companyMotos.map(m => m.id);
    const motoMap = Object.fromEntries(companyMotos.map(m => [m.id, m]));

    if (motoIds.length === 0) return res.json([]);

    let query = db.select().from(maintenanceRecordsTable).$dynamic();
    const conds: any[] = [];
    if (motoId) conds.push(eq(maintenanceRecordsTable.motoId, parseInt(motoId)));
    if (status) conds.push(eq(maintenanceRecordsTable.status, status));
    if (conds.length) query = query.where(and(...conds));
    const rows = await query.orderBy(maintenanceRecordsTable.createdAt);
    // Filter to company's motos
    const filtered = rows.filter(r => motoIds.includes(r.motoId));
    res.json(filtered.map(r => fmtRecord(r, motoMap[r.motoId])));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/maintenance", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { motoId, type, title, description, status, priority, cost, scheduledDate, technicianName, notes } = req.body;
    // Verify moto belongs to company
    const [moto] = await db.select().from(motosTable)
      .where(and(eq(motosTable.id, motoId), eq(motosTable.companyId, cid)));
    if (!moto) return res.status(404).json({ error: "Moto not found" });
    const [row] = await db.insert(maintenanceRecordsTable).values({
      motoId, type: type || "preventive", title, description,
      status: status || "pending", priority: priority || "medium",
      cost, scheduledDate, technicianName, notes,
    }).returning();
    res.status(201).json(fmtRecord(row, moto));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/maintenance/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { type, title, description, status, priority, cost, scheduledDate, completedDate, technicianName, notes } = req.body;
    const [row] = await db.update(maintenanceRecordsTable).set({
      ...(type !== undefined && { type }),
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(status !== undefined && { status }),
      ...(priority !== undefined && { priority }),
      ...(cost !== undefined && { cost }),
      ...(scheduledDate !== undefined && { scheduledDate }),
      ...(completedDate !== undefined && { completedDate }),
      ...(technicianName !== undefined && { technicianName }),
      ...(notes !== undefined && { notes }),
      updatedAt: new Date(),
    }).where(eq(maintenanceRecordsTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    const [moto] = await db.select().from(motosTable).where(eq(motosTable.id, row.motoId));
    res.json(fmtRecord(row, moto));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/maintenance/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(maintenanceRecordsTable).where(eq(maintenanceRecordsTable.id, id));
    res.status(204).send();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
