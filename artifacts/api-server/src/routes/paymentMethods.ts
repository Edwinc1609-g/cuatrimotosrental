import { Router } from "express";
import { db, paymentMethodsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function fmt(m: any) {
  return { ...m, createdAt: m.createdAt?.toISOString?.() || m.createdAt };
}

router.get("/payment-methods", async (req, res) => {
  try {
    const rows = await db.select().from(paymentMethodsTable).orderBy(paymentMethodsTable.name);
    res.json(rows.map(fmt));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/payment-methods", async (req, res) => {
  try {
    const { name, type, icon, active } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "name is required" });
    const [row] = await db.insert(paymentMethodsTable).values({
      name: name.trim(),
      type: type || "cash",
      icon: icon || "wallet",
      active: active !== false,
    }).returning();
    res.status(201).json(fmt(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/payment-methods/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, type, icon, active } = req.body;
    const [row] = await db.update(paymentMethodsTable)
      .set({ name, type, icon, ...(active !== undefined && { active }) })
      .where(eq(paymentMethodsTable.id, id))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(fmt(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/payment-methods/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(paymentMethodsTable).where(eq(paymentMethodsTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
