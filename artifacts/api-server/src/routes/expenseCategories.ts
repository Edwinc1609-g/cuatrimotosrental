import { Router } from "express";
import { db } from "@workspace/db";
import { expenseCategoriesTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

router.get("/expense-categories", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(expenseCategoriesTable)
      .where(eq(expenseCategoriesTable.companyId, cid))
      .orderBy(expenseCategoriesTable.name);
    res.json(rows);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/expense-categories", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "El nombre es requerido" });
    const [row] = await db.insert(expenseCategoriesTable).values({ companyId: cid, name: name.trim() }).returning();
    res.status(201).json(row);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/expense-categories/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { name, active } = req.body;
    const [row] = await db.update(expenseCategoriesTable)
      .set({ ...(name !== undefined && { name: name.trim() }), ...(active !== undefined && { active }) })
      .where(and(eq(expenseCategoriesTable.id, id), eq(expenseCategoriesTable.companyId, cid)))
      .returning();
    if (!row) return res.status(404).json({ error: "Categoría no encontrada" });
    res.json(row);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/expense-categories/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    await db.delete(expenseCategoriesTable)
      .where(and(eq(expenseCategoriesTable.id, id), eq(expenseCategoriesTable.companyId, cid)));
    res.json({ success: true });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
