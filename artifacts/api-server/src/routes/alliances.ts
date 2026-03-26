import { Router } from "express";
import { db, alliancesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/alliances", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(alliancesTable)
      .where(eq(alliancesTable.companyId, cid))
      .orderBy(alliancesTable.name);
    res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString() })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/alliances", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, type, contactName, contactEmail, contactPhone, commissionPercent, active, notes } = req.body;
    const [row] = await db.insert(alliancesTable).values({
      companyId: cid, name, type: type || "hotel", contactName, contactEmail, contactPhone,
      commissionPercent: commissionPercent || 0, active: active !== undefined ? active : true, notes,
    }).returning();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString() });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/alliances/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, type, contactName, contactEmail, contactPhone, commissionPercent, active, notes } = req.body;
    const [row] = await db.update(alliancesTable)
      .set({ name, type, contactName, contactEmail, contactPhone, commissionPercent, active, notes })
      .where(and(eq(alliancesTable.id, parseInt(req.params.id)), eq(alliancesTable.companyId, cid)))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString() });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/alliances/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    await db.delete(alliancesTable)
      .where(and(eq(alliancesTable.id, parseInt(req.params.id)), eq(alliancesTable.companyId, cid)));
    res.status(204).send();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
