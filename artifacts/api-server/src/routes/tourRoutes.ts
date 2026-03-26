import { Router } from "express";
import { db, tourRoutesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/tour-routes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(tourRoutesTable)
      .where(eq(tourRoutesTable.companyId, cid))
      .orderBy(tourRoutesTable.name);
    res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/tour-routes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, description, durationMinutes, priceBase, difficulty, maxPassengers, active } = req.body;
    const [row] = await db.insert(tourRoutesTable).values({
      companyId: cid, name, description, durationMinutes, priceBase,
      difficulty: difficulty || "medium", maxPassengers: maxPassengers || 1,
      active: active !== undefined ? active : true,
    }).returning();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.get("/tour-routes/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [row] = await db.select().from(tourRoutesTable)
      .where(and(eq(tourRoutesTable.id, parseInt(req.params.id)), eq(tourRoutesTable.companyId, cid)));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/tour-routes/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, description, durationMinutes, priceBase, difficulty, maxPassengers, active } = req.body;
    const [row] = await db.update(tourRoutesTable).set({
      name, description, durationMinutes, priceBase, difficulty, maxPassengers, active, updatedAt: new Date(),
    }).where(and(eq(tourRoutesTable.id, parseInt(req.params.id)), eq(tourRoutesTable.companyId, cid))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/tour-routes/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    await db.delete(tourRoutesTable)
      .where(and(eq(tourRoutesTable.id, parseInt(req.params.id)), eq(tourRoutesTable.companyId, cid)));
    res.status(204).send();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
