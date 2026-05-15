import { Router } from "express";
import { db, sociosTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/socios", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(sociosTable).where(eq(sociosTable.companyId, cid));
    res.json(rows);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/socios", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, percentage } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "name required" });
    const [row] = await db.insert(sociosTable).values({ companyId: cid, name: name.trim(), percentage: parseFloat(percentage) || 0 }).returning();
    res.status(201).json(row);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/socios/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { name, percentage, active } = req.body;
    const [row] = await db.update(sociosTable)
      .set({ ...(name !== undefined && { name }), ...(percentage !== undefined && { percentage: parseFloat(percentage) }), ...(active !== undefined && { active }) })
      .where(and(eq(sociosTable.id, id), eq(sociosTable.companyId, cid))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/socios/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    await db.delete(sociosTable).where(and(eq(sociosTable.id, id), eq(sociosTable.companyId, cid)));
    res.status(204).end();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
