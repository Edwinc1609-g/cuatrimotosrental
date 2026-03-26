import { Router } from "express";
import { db, maintenanceRecordsTable, motosTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";

const router = Router();

function fmtRecord(r: any, moto?: any) {
  return {
    ...r,
    createdAt: r.createdAt?.toISOString?.() || r.createdAt,
    updatedAt: r.updatedAt?.toISOString?.() || r.updatedAt,
    moto: moto ? { ...moto, createdAt: moto.createdAt?.toISOString?.(), available: moto.status === "available" } : undefined,
  };
}

router.get("/maintenance", async (req, res) => {
  try {
    const { motoId, status } = req.query as Record<string, string>;
    let query = db.select().from(maintenanceRecordsTable).$dynamic();
    const conds = [];
    if (motoId) conds.push(eq(maintenanceRecordsTable.motoId, parseInt(motoId)));
    if (status) conds.push(eq(maintenanceRecordsTable.status, status));
    if (conds.length) query = query.where(and(...conds));
    const rows = await query.orderBy(maintenanceRecordsTable.createdAt);
    
    const motos = await db.select().from(motosTable);
    const motoMap = Object.fromEntries(motos.map(m => [m.id, m]));
    
    res.json(rows.map(r => fmtRecord(r, motoMap[r.motoId])));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/maintenance", async (req, res) => {
  try {
    const { motoId, type, title, description, status, priority, cost, scheduledDate, technicianName, notes } = req.body;
    const [row] = await db.insert(maintenanceRecordsTable).values({
      motoId, type: type || "preventive", title, description,
      status: status || "pending",
      priority: priority || "medium",
      cost, scheduledDate, technicianName, notes,
    }).returning();
    const [moto] = await db.select().from(motosTable).where(eq(motosTable.id, motoId));
    res.status(201).json(fmtRecord(row, moto));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/maintenance/:id", async (req, res) => {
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
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/maintenance/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(maintenanceRecordsTable).where(eq(maintenanceRecordsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
