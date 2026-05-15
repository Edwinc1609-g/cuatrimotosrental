import { Router } from "express";
import { db, paquetesTable, reservationPaquetesTable, reservationsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();

// ── Paquetes catalog ─────────────────────────────────────────────────────────

router.get("/paquetes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(paquetesTable)
      .where(eq(paquetesTable.companyId, cid))
      .orderBy(paquetesTable.name);
    res.json(rows);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/paquetes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { name, description, pricePerPerson, commissionPercent, providerName } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: "name required" });
    const [row] = await db.insert(paquetesTable).values({
      companyId: cid,
      name: name.trim(),
      description: description?.trim() || null,
      pricePerPerson: parseFloat(pricePerPerson) || 0,
      commissionPercent: parseFloat(commissionPercent) || 0,
      providerName: providerName?.trim() || null,
    }).returning();
    res.status(201).json(row);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.put("/paquetes/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const { name, description, pricePerPerson, commissionPercent, providerName, active } = req.body;
    const updates: any = {};
    if (name !== undefined) updates.name = name.trim();
    if (description !== undefined) updates.description = description?.trim() || null;
    if (pricePerPerson !== undefined) updates.pricePerPerson = parseFloat(pricePerPerson);
    if (commissionPercent !== undefined) updates.commissionPercent = parseFloat(commissionPercent);
    if (providerName !== undefined) updates.providerName = providerName?.trim() || null;
    if (active !== undefined) updates.active = active;
    const [row] = await db.update(paquetesTable).set(updates)
      .where(and(eq(paquetesTable.id, id), eq(paquetesTable.companyId, cid))).returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/paquetes/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    await db.update(paquetesTable).set({ active: false })
      .where(and(eq(paquetesTable.id, id), eq(paquetesTable.companyId, cid)));
    res.status(204).end();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// ── Reservation paquetes ─────────────────────────────────────────────────────

router.get("/reservations/:id/paquetes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const reservationId = parseInt(req.params.id);
    const rows = await db.select().from(reservationPaquetesTable)
      .where(and(eq(reservationPaquetesTable.reservationId, reservationId), eq(reservationPaquetesTable.companyId, cid)))
      .orderBy(reservationPaquetesTable.createdAt);
    const paqueteIds = [...new Set(rows.map(r => r.paqueteId))];
    const pkts = paqueteIds.length > 0
      ? await db.select().from(paquetesTable).where(eq(paquetesTable.companyId, cid))
      : [];
    const pktMap = Object.fromEntries(pkts.map(p => [p.id, p]));
    res.json(rows.map(r => ({ ...r, paquete: pktMap[r.paqueteId] || null, createdAt: r.createdAt?.toISOString?.() || r.createdAt, paidToProviderAt: r.paidToProviderAt?.toISOString?.() || r.paidToProviderAt })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.post("/reservations/:id/paquetes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const reservationId = parseInt(req.params.id);
    const { paqueteId, numPersons, notes } = req.body;
    if (!paqueteId) return res.status(400).json({ error: "paqueteId required" });

    const [pkt] = await db.select().from(paquetesTable)
      .where(and(eq(paquetesTable.id, parseInt(paqueteId)), eq(paquetesTable.companyId, cid)));
    if (!pkt) return res.status(404).json({ error: "Paquete not found" });

    const n = parseInt(numPersons) || 1;
    const totalPrice = pkt.pricePerPerson * n;
    const commissionAmount = totalPrice * (pkt.commissionPercent / 100);
    const providerAmount = totalPrice - commissionAmount;

    const [row] = await db.insert(reservationPaquetesTable).values({
      companyId: cid,
      reservationId,
      paqueteId: pkt.id,
      numPersons: n,
      pricePerPerson: pkt.pricePerPerson,
      totalPrice,
      commissionPercent: pkt.commissionPercent,
      commissionAmount,
      providerAmount,
      notes: notes?.trim() || null,
    }).returning();
    res.status(201).json({ ...row, paquete: pkt, createdAt: row.createdAt?.toISOString?.() || row.createdAt });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

router.delete("/reservations/:rid/paquetes/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    await db.delete(reservationPaquetesTable)
      .where(and(eq(reservationPaquetesTable.id, id), eq(reservationPaquetesTable.companyId, cid)));
    res.status(204).end();
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// Mark as paid to provider
router.post("/reservations/:rid/paquetes/:id/mark-paid", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = parseInt(req.params.id);
    const [row] = await db.update(reservationPaquetesTable)
      .set({ paidToProvider: true, paidToProviderAt: new Date() })
      .where(and(eq(reservationPaquetesTable.id, id), eq(reservationPaquetesTable.companyId, cid)))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json({ ...row, createdAt: row.createdAt?.toISOString?.() || row.createdAt, paidToProviderAt: row.paidToProviderAt?.toISOString?.() || row.paidToProviderAt });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /paquetes/pendientes — all unpaid provider amounts grouped by provider
router.get("/paquetes/pendientes", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const rows = await db.select().from(reservationPaquetesTable)
      .where(and(eq(reservationPaquetesTable.companyId, cid), eq(reservationPaquetesTable.paidToProvider, false)))
      .orderBy(desc(reservationPaquetesTable.createdAt));

    const pktIds = [...new Set(rows.map(r => r.paqueteId))];
    const pkts = pktIds.length > 0
      ? await db.select().from(paquetesTable).where(eq(paquetesTable.companyId, cid))
      : [];
    const pktMap = Object.fromEntries(pkts.map(p => [p.id, p]));

    const resIds = [...new Set(rows.map(r => r.reservationId))];
    const reservations = resIds.length > 0
      ? await db.select({ id: reservationsTable.id, reservationCode: reservationsTable.reservationCode, clientName: reservationsTable.clientName })
          .from(reservationsTable).where(eq(reservationsTable.companyId, cid))
      : [];
    const resMap = Object.fromEntries(reservations.map(r => [r.id, r]));

    res.json(rows.map(r => ({
      ...r,
      paquete: pktMap[r.paqueteId] || null,
      reservation: resMap[r.reservationId] || null,
      createdAt: r.createdAt?.toISOString?.() || r.createdAt,
    })));
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

// GET /paquetes/stats — summary of commissions earned
router.get("/paquetes/stats", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const all = await db.select().from(reservationPaquetesTable).where(eq(reservationPaquetesTable.companyId, cid));
    const totalCommission = all.reduce((s, r) => s + (r.commissionAmount || 0), 0);
    const totalProviderPending = all.filter(r => !r.paidToProvider).reduce((s, r) => s + (r.providerAmount || 0), 0);
    const totalProviderPaid = all.filter(r => r.paidToProvider).reduce((s, r) => s + (r.providerAmount || 0), 0);
    res.json({ totalCommission, totalProviderPending, totalProviderPaid, count: all.length });
  } catch (err) { req.log.error(err); res.status(500).json({ error: "Internal server error" }); }
});

export default router;
