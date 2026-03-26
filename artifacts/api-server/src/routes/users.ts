import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";
import bcrypt from "bcryptjs";

const router = Router();

router.get("/users", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const users = await db
      .select({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        active: usersTable.active,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(eq(usersTable.companyId, cid))
      .orderBy(usersTable.name);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: "Error al obtener usuarios" });
  }
});

router.post("/users", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "Nombre, email y contraseña son requeridos" });
    }

    const validRoles = ["admin", "guide", "staff"];
    const userRole = validRoles.includes(role) ? role : "guide";

    const [existing] = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, email.toLowerCase()), eq(usersTable.companyId, cid)));

    if (existing) {
      return res.status(409).json({ error: "Ya existe un usuario con ese email en esta empresa" });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [user] = await db
      .insert(usersTable)
      .values({
        companyId: cid,
        name,
        email: email.toLowerCase(),
        passwordHash,
        role: userRole,
        active: true,
      })
      .returning({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        active: usersTable.active,
        createdAt: usersTable.createdAt,
      });

    res.status(201).json(user);
  } catch (err) {
    res.status(500).json({ error: "Error al crear usuario" });
  }
});

router.put("/users/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { name, role, active, password } = req.body;

    const [existing] = await db
      .select()
      .from(usersTable)
      .where(and(eq(usersTable.id, id), eq(usersTable.companyId, cid)));

    if (!existing) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    const updates: any = {};
    if (name !== undefined) updates.name = name;
    if (role !== undefined && ["admin", "guide", "staff"].includes(role)) updates.role = role;
    if (active !== undefined) updates.active = active;
    if (password) updates.passwordHash = await bcrypt.hash(password, 12);

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(and(eq(usersTable.id, id), eq(usersTable.companyId, cid)))
      .returning({
        id: usersTable.id,
        name: usersTable.name,
        email: usersTable.email,
        role: usersTable.role,
        active: usersTable.active,
        createdAt: usersTable.createdAt,
      });

    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Error al actualizar usuario" });
  }
});

router.delete("/users/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);

    const [existing] = await db
      .select()
      .from(usersTable)
      .where(and(eq(usersTable.id, id), eq(usersTable.companyId, cid)));

    if (!existing) {
      return res.status(404).json({ error: "Usuario no encontrado" });
    }

    if (existing.id === req.auth!.userId) {
      return res.status(400).json({ error: "No puedes desactivar tu propia cuenta" });
    }

    const [updated] = await db
      .update(usersTable)
      .set({ active: false })
      .where(and(eq(usersTable.id, id), eq(usersTable.companyId, cid)))
      .returning({ id: usersTable.id });

    res.json({ success: true, id: updated.id });
  } catch (err) {
    res.status(500).json({ error: "Error al desactivar usuario" });
  }
});

export default router;
