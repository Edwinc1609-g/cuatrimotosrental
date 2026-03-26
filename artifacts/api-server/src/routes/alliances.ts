import { Router } from "express";
import { db, alliancesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/alliances", async (req, res) => {
  try {
    const rows = await db.select().from(alliancesTable).orderBy(alliancesTable.name);
    res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/alliances", async (req, res) => {
  try {
    const { name, type, contactName, contactEmail, contactPhone, commissionPercent, active, notes } = req.body;
    const [row] = await db.insert(alliancesTable).values({
      name, type: type || "hotel", contactName, contactEmail, contactPhone,
      commissionPercent: commissionPercent || 0,
      active: active !== undefined ? active : true,
      notes,
    }).returning();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString() });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/alliances/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, type, contactName, contactEmail, contactPhone, commissionPercent, active, notes } = req.body;
    const [row] = await db.update(alliancesTable).set({ name, type, contactName, contactEmail, contactPhone, commissionPercent, active, notes })
      .where(eq(alliancesTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString() });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/alliances/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(alliancesTable).where(eq(alliancesTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
