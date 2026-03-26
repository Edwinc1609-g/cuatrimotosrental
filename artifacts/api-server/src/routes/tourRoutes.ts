import { Router } from "express";
import { db, tourRoutesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/tour-routes", async (req, res) => {
  try {
    const rows = await db.select().from(tourRoutesTable).orderBy(tourRoutesTable.name);
    res.json(rows.map(r => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/tour-routes", async (req, res) => {
  try {
    const { name, description, durationMinutes, priceBase, difficulty, maxPassengers, active } = req.body;
    const [row] = await db.insert(tourRoutesTable).values({
      name, description, durationMinutes, priceBase,
      difficulty: difficulty || "medium",
      maxPassengers: maxPassengers || 1,
      active: active !== undefined ? active : true,
    }).returning();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tour-routes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [row] = await db.select().from(tourRoutesTable).where(eq(tourRoutesTable.id, id));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/tour-routes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, description, durationMinutes, priceBase, difficulty, maxPassengers, active } = req.body;
    const [row] = await db.update(tourRoutesTable).set({
      name, description, durationMinutes, priceBase, difficulty, maxPassengers, active,
      updatedAt: new Date(),
    }).where(eq(tourRoutesTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/tour-routes/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(tourRoutesTable).where(eq(tourRoutesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
