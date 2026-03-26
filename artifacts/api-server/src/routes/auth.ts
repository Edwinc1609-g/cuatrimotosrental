import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, companiesTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth, signToken } from "../middleware/auth";

const router = Router();

function fmtCompany(c: any) {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    active: c.active,
    trialEndsAt: c.trialEndsAt?.toISOString?.() || c.trialEndsAt,
    createdAt: c.createdAt?.toISOString?.() || c.createdAt,
  };
}

function fmtUser(u: any) {
  return {
    id: u.id,
    companyId: u.companyId,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
  };
}

// ── POST /auth/register ──────────────────────────────────────────────────────
// Create a new company + admin user; returns JWT
router.post("/auth/register", async (req, res) => {
  try {
    const { companyName, companyCode, adminName, adminEmail, adminPassword } = req.body;

    if (!companyName?.trim()) return res.status(400).json({ error: "companyName is required" });
    if (!companyCode?.trim()) return res.status(400).json({ error: "companyCode is required" });
    if (!adminEmail?.trim()) return res.status(400).json({ error: "adminEmail is required" });
    if (!adminPassword || adminPassword.length < 6) return res.status(400).json({ error: "adminPassword must be at least 6 characters" });

    const code = companyCode.trim().toUpperCase().replace(/\s+/g, "");

    // Check if company code is taken
    const [existing] = await db.select().from(companiesTable).where(eq(companiesTable.code, code));
    if (existing) return res.status(409).json({ error: "Company code is already taken" });

    // Check if email is taken within any company
    const [existingEmail] = await db.select().from(usersTable).where(eq(usersTable.email, adminEmail.trim().toLowerCase()));
    if (existingEmail) return res.status(409).json({ error: "Email is already registered" });

    // Trial period: 15 days
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 15);

    // Create company
    const [company] = await db.insert(companiesTable).values({
      code,
      name: companyName.trim(),
      trialEndsAt,
      active: true,
    }).returning();

    // Hash password and create admin user
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    const [user] = await db.insert(usersTable).values({
      companyId: company.id,
      name: adminName?.trim() || adminEmail.split("@")[0],
      email: adminEmail.trim().toLowerCase(),
      passwordHash,
      role: "admin",
      active: true,
    }).returning();

    const token = signToken({ userId: user.id, companyId: company.id, role: user.role });

    res.status(201).json({ token, company: fmtCompany(company), user: fmtUser(user) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /auth/lookup-company ────────────────────────────────────────────────
// Find a company by code (for login step 1)
router.post("/auth/lookup-company", async (req, res) => {
  try {
    const { code } = req.body;
    if (!code?.trim()) return res.status(400).json({ error: "code is required" });

    const [company] = await db.select().from(companiesTable)
      .where(eq(companiesTable.code, code.trim().toUpperCase()));

    if (!company) return res.status(404).json({ error: "Company not found" });
    if (!company.active) return res.status(403).json({ error: "Company account is inactive" });

    res.json({ id: company.id, name: company.name, code: company.code });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── POST /auth/login ─────────────────────────────────────────────────────────
router.post("/auth/login", async (req, res) => {
  try {
    const { companyCode, email, password } = req.body;

    if (!companyCode?.trim()) return res.status(400).json({ error: "companyCode is required" });
    if (!email?.trim()) return res.status(400).json({ error: "email is required" });
    if (!password) return res.status(400).json({ error: "password is required" });

    const [company] = await db.select().from(companiesTable)
      .where(eq(companiesTable.code, companyCode.trim().toUpperCase()));

    if (!company || !company.active) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const [user] = await db.select().from(usersTable)
      .where(and(
        eq(usersTable.companyId, company.id),
        eq(usersTable.email, email.trim().toLowerCase())
      ));

    if (!user || !user.active) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = signToken({ userId: user.id, companyId: company.id, role: user.role });

    res.json({ token, company: fmtCompany(company), user: fmtUser(user) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /auth/me ─────────────────────────────────────────────────────────────
router.get("/auth/me", requireAuth, async (req, res) => {
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.auth!.userId));
    if (!user) return res.status(404).json({ error: "User not found" });

    const [company] = await db.select().from(companiesTable).where(eq(companiesTable.id, req.auth!.companyId));
    if (!company) return res.status(404).json({ error: "Company not found" });

    res.json({ user: fmtUser(user), company: fmtCompany(company) });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
