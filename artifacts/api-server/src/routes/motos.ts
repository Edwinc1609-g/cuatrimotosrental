import { Router } from "express";
import { db, motosTable, reservationsTable } from "@workspace/db";
import { eq, and, or, lt, gt } from "drizzle-orm";

const router = Router();

router.get("/motos", async (req, res) => {
  try {
    const { date, startTime, endTime } = req.query as Record<string, string>;
    const rows = await db.select().from(motosTable).orderBy(motosTable.name);

    if (date && startTime && endTime) {
      const conflicting = await db.select({ motoId: reservationsTable.motoId })
        .from(reservationsTable)
        .where(
          and(
            eq(reservationsTable.date, date),
            or(
              and(lt(reservationsTable.startTime, endTime), gt(reservationsTable.endTime, startTime))
            )
          )
        );
      const busyIds = new Set(conflicting.map(r => r.motoId));
      return res.json(rows.map(r => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        available: r.status === "available" && !busyIds.has(r.id),
      })));
    }

    res.json(rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), available: r.status === "available" })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/motos", async (req, res) => {
  try {
    const { name, plate, brand, model, year, color, status, notes } = req.body;
    const [row] = await db.insert(motosTable).values({
      name, plate, brand, model, year, color,
      status: status || "available",
      notes,
    }).returning();
    res.status(201).json({ ...row, createdAt: row.createdAt.toISOString(), available: row.status === "available" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/motos/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const [row] = await db.select().from(motosTable).where(eq(motosTable.id, id));
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), available: row.status === "available" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/motos/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const { name, plate, brand, model, year, color, status, notes } = req.body;
    const [row] = await db.update(motosTable).set({ name, plate, brand, model, year, color, status, notes })
      .where(eq(motosTable.id, id)).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt.toISOString(), available: row.status === "available" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/motos/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    await db.delete(motosTable).where(eq(motosTable.id, id));
    res.status(204).send();
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
