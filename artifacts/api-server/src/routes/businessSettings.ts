import { Router } from "express";
import { db, businessSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

function fmt(s: any) {
  return { ...s, updatedAt: s.updatedAt?.toISOString?.() || s.updatedAt };
}

const SINGLETON_ID = 1;

// GET current settings (always returns something)
router.get("/business-settings", async (req, res) => {
  try {
    const [row] = await db.select().from(businessSettingsTable).where(eq(businessSettingsTable.id, SINGLETON_ID));
    if (!row) {
      // Return defaults without persisting
      return res.json({ id: SINGLETON_ID, name: "QuadTours", legalName: null, nit: null, address: null, city: null, phone: null, email: null, website: null, logoUrl: null, updatedAt: new Date().toISOString() });
    }
    res.json(fmt(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// PUT upsert settings
router.put("/business-settings", async (req, res) => {
  try {
    const { name, legalName, nit, address, city, phone, email, website, logoUrl } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "name is required" });

    const values = {
      name: name.trim(),
      legalName: legalName?.trim() || null,
      nit: nit?.trim() || null,
      address: address?.trim() || null,
      city: city?.trim() || null,
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      website: website?.trim() || null,
      logoUrl: logoUrl?.trim() || null,
      updatedAt: new Date(),
    };

    // Try update first, insert if not exists
    const [existing] = await db.select().from(businessSettingsTable).where(eq(businessSettingsTable.id, SINGLETON_ID));
    let row;
    if (existing) {
      [row] = await db.update(businessSettingsTable).set(values).where(eq(businessSettingsTable.id, SINGLETON_ID)).returning();
    } else {
      [row] = await db.insert(businessSettingsTable).values({ id: SINGLETON_ID, ...values }).returning();
    }
    res.json(fmt(row));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
