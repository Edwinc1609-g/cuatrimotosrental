import { Router } from "express";
import { db, paymentMethodsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

function fmt(m: any) {
  return { ...m, createdAt: m.createdAt?.toISOString?.() || m.createdAt };
}

router.get("/payment-methods", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(paymentMethodsTable)
      .where(eq(paymentMethodsTable.companyId, cid))
      .orderBy(paymentMethodsTable.name);
    res.json(rows.map(fmt));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/payment-methods", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, type, icon, active } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "name is required" });
    const [row] = await db.insert(paymentMethodsTable).values({
      companyId: cid, name: name.trim(), type: type || "cash", icon: icon || "wallet", active: active !== false,
    }).returning();
    res.status(201).json(fmt(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/payment-methods/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, type, icon, active } = req.body;
    const [row] = await db.update(paymentMethodsTable)
      .set({ name, type, icon, ...(active !== undefined && { active }) })
      .where(and(eq(paymentMethodsTable.id, parseInt(req.params.id)), eq(paymentMethodsTable.companyId, cid)))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(fmt(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/payment-methods/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    await db.delete(paymentMethodsTable)
      .where(and(eq(paymentMethodsTable.id, parseInt(req.params.id)), eq(paymentMethodsTable.companyId, cid)));
    res.status(204).send();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
