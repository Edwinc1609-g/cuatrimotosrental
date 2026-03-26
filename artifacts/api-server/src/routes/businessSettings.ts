import { Router } from "express";
import { db, businessSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

function fmt(s: any) {
  return { ...s, updatedAt: s.updatedAt?.toISOString?.() || s.updatedAt };
}

router.get("/business-settings", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const [row] = await db.select().from(businessSettingsTable).where(eq(businessSettingsTable.companyId, cid));
    if (!row) {
      return res.json({ companyId: cid, name: "Mi Empresa", legalName: null, nit: null, address: null, city: null, phone: null, email: null, website: null, logoUrl: null, updatedAt: new Date().toISOString() });
    }
    res.json(fmt(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/business-settings", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, legalName, nit, address, city, phone, email, website, logoUrl } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "name is required" });

    const values = {
      name: name.trim(), legalName: legalName?.trim() || null,
      nit: nit?.trim() || null, address: address?.trim() || null,
      city: city?.trim() || null, phone: phone?.trim() || null,
      email: email?.trim() || null, website: website?.trim() || null,
      logoUrl: logoUrl?.trim() || null, updatedAt: new Date(),
    };

    const [existing] = await db.select().from(businessSettingsTable).where(eq(businessSettingsTable.companyId, cid));
    let row;
    if (existing) {
      [row] = await db.update(businessSettingsTable).set(values).where(eq(businessSettingsTable.companyId, cid)).returning();
    } else {
      [row] = await db.insert(businessSettingsTable).values({ companyId: cid, ...values }).returning();
    }
    res.json(fmt(row));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
