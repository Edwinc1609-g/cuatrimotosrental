import { Router } from "express";
import {
  db,
  debtsTable,
  debtPaymentsTable,
  clientsTable,
  cashSessionsTable,
  cashTransactionsTable,
  paymentMethodsTable,
} from "@workspace/db";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { requireAuth } from "../middleware/auth";

const router = Router();
const DEBT_KINDS = ["receivable", "payable"] as const;
type DebtKind = (typeof DEBT_KINDS)[number];

function validDueDate(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || value === "" ||
    (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

router.get("/debts", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const kind = req.query.kind;
    if (typeof kind !== "string" || !DEBT_KINDS.includes(kind as DebtKind)) {
      return res.status(400).json({ error: "kind must be receivable or payable" });
    }

    const debts = await db.select().from(debtsTable)
      .where(and(eq(debtsTable.companyId, cid), eq(debtsTable.kind, kind)))
      .orderBy(desc(debtsTable.createdAt));
    if (debts.length === 0) return res.json([]);

    const debtIds = debts.map(debt => debt.id);
    const payments = await db.select({
      id: debtPaymentsTable.id,
      debtId: debtPaymentsTable.debtId,
      amount: cashTransactionsTable.amount,
      description: cashTransactionsTable.description,
      createdAt: cashTransactionsTable.createdAt,
      createdBy: cashTransactionsTable.createdBy,
      paymentMethodName: paymentMethodsTable.name,
    })
      .from(debtPaymentsTable)
      .innerJoin(cashTransactionsTable, eq(debtPaymentsTable.cashTransactionId, cashTransactionsTable.id))
      .leftJoin(paymentMethodsTable, eq(cashTransactionsTable.paymentMethodId, paymentMethodsTable.id))
      .where(inArray(debtPaymentsTable.debtId, debtIds))
      .orderBy(desc(cashTransactionsTable.createdAt));

    const paymentsByDebt = new Map<number, typeof payments>();
    for (const payment of payments) {
      const current = paymentsByDebt.get(payment.debtId) ?? [];
      current.push(payment);
      paymentsByDebt.set(payment.debtId, current);
    }

    return res.json(debts.map(debt => ({
      ...debt,
      createdAt: debt.createdAt.toISOString(),
      updatedAt: debt.updatedAt.toISOString(),
      payments: paymentsByDebt.get(debt.id) ?? [],
    })));
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/debts", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const { kind, clientId, partyName, description, totalAmount, dueDate } = req.body;
    const amount = Number(totalAmount);
    if (!DEBT_KINDS.includes(kind)) return res.status(400).json({ error: "Tipo de deuda inválido" });
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "El monto debe ser mayor que cero" });
    if (!description?.trim()) return res.status(400).json({ error: "El concepto es requerido" });
    if (!validDueDate(dueDate)) return res.status(400).json({ error: "La fecha de vencimiento no es válida" });

    let linkedClientId: number | null = null;
    let resolvedPartyName = typeof partyName === "string" ? partyName.trim() : "";
    if (kind === "receivable") {
      const parsedClientId = Number(clientId);
      if (!Number.isInteger(parsedClientId) || parsedClientId <= 0) {
        return res.status(400).json({ error: "Selecciona un cliente" });
      }
      const [client] = await db.select({
        id: clientsTable.id,
        name: clientsTable.name,
      }).from(clientsTable).where(and(
        eq(clientsTable.id, parsedClientId),
        eq(clientsTable.companyId, cid),
      ));
      if (!client) return res.status(404).json({ error: "Cliente no encontrado" });
      linkedClientId = client.id;
      resolvedPartyName = client.name;
    } else if (!resolvedPartyName) {
      return res.status(400).json({ error: "El proveedor es requerido" });
    }

    const [debt] = await db.insert(debtsTable).values({
      companyId: cid,
      kind,
      clientId: linkedClientId,
      partyName: resolvedPartyName,
      description: description.trim(),
      totalAmount: amount,
      balance: amount,
      dueDate: dueDate || null,
    }).returning();

    return res.status(201).json(debt);
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/debts/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = Number(req.params.id);
    const { clientId, partyName, description, totalAmount, dueDate } = req.body;
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Identificador inválido" });
    if (totalAmount !== undefined && (!Number.isFinite(Number(totalAmount)) || Number(totalAmount) <= 0)) {
      return res.status(400).json({ error: "El monto debe ser mayor que cero" });
    }
    if (description !== undefined && !description?.trim()) return res.status(400).json({ error: "El concepto es requerido" });
    if (!validDueDate(dueDate)) return res.status(400).json({ error: "La fecha de vencimiento no es válida" });

    const [current] = await db.select().from(debtsTable).where(and(
      eq(debtsTable.id, id),
      eq(debtsTable.companyId, cid),
    ));
    if (!current) return res.status(404).json({ error: "Deuda no encontrada" });

    let linkedClientId = current.clientId;
    let resolvedPartyName = typeof partyName === "string" ? partyName.trim() : current.partyName;
    if (current.kind === "receivable" && clientId !== undefined) {
      const parsedClientId = Number(clientId);
      const [client] = Number.isInteger(parsedClientId) && parsedClientId > 0
        ? await db.select({ id: clientsTable.id, name: clientsTable.name }).from(clientsTable)
          .where(and(eq(clientsTable.id, parsedClientId), eq(clientsTable.companyId, cid)))
        : [];
      if (!client) return res.status(404).json({ error: "Cliente no encontrado" });
      linkedClientId = client.id;
      resolvedPartyName = client.name;
    }
    if (current.kind === "payable" && partyName !== undefined && !resolvedPartyName) {
      return res.status(400).json({ error: "El proveedor es requerido" });
    }

    const newTotal = totalAmount === undefined ? current.totalAmount : Number(totalAmount);
    const amountPaid = current.totalAmount - current.balance;
    if (newTotal < amountPaid) {
      return res.status(400).json({ error: "El monto total no puede ser menor a lo ya abonado" });
    }
    const newBalance = newTotal - amountPaid;

    const [updated] = await db.update(debtsTable).set({
      ...(current.kind === "receivable" && { clientId: linkedClientId }),
      partyName: resolvedPartyName,
      ...(description !== undefined && { description: description.trim() }),
      totalAmount: newTotal,
      balance: newBalance,
      status: newBalance === 0 ? "paid" : "open",
      ...(dueDate !== undefined && { dueDate: dueDate || null }),
      updatedAt: new Date(),
    }).where(and(eq(debtsTable.id, id), eq(debtsTable.companyId, cid))).returning();

    return res.json(updated);
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/debts/:id", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Identificador inválido" });

    const [debt] = await db.select({ id: debtsTable.id }).from(debtsTable).where(and(
      eq(debtsTable.id, id),
      eq(debtsTable.companyId, cid),
    ));
    if (!debt) return res.status(404).json({ error: "Deuda no encontrada" });
    const [payment] = await db.select({ id: debtPaymentsTable.id }).from(debtPaymentsTable)
      .where(eq(debtPaymentsTable.debtId, id)).limit(1);
    if (payment) return res.status(409).json({ error: "No se puede eliminar una deuda con abonos registrados" });

    await db.delete(debtsTable).where(and(eq(debtsTable.id, id), eq(debtsTable.companyId, cid)));
    return res.status(204).end();
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/debts/:id/payments", requireAuth, async (req, res) => {
  try {
    const cid = req.auth!.companyId;
    const id = Number(req.params.id);
    const amount = Number(req.body.amount);
    const paymentMethodId = req.body.paymentMethodId ? Number(req.body.paymentMethodId) : null;
    const note = typeof req.body.description === "string" ? req.body.description.trim() : "";
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: "Identificador inválido" });
    if (!Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "El abono debe ser mayor que cero" });

    const result = await db.transaction(async txDb => {
      const [debt] = await txDb.select().from(debtsTable).where(and(
        eq(debtsTable.id, id),
        eq(debtsTable.companyId, cid),
      ));
      if (!debt) return { ok: false as const, error: "Deuda no encontrada", status: 404 as const };
      if (amount > debt.balance) return { ok: false as const, error: "El abono no puede superar el saldo pendiente", status: 400 as const };

      const [session] = await txDb.select().from(cashSessionsTable).where(and(
        eq(cashSessionsTable.companyId, cid),
        eq(cashSessionsTable.status, "open"),
      ));
      if (!session) return { ok: false as const, error: "NO_CASH_SESSION", status: 400 as const };

      let paymentMethodName = "Efectivo";
      if (paymentMethodId !== null) {
        if (!Number.isInteger(paymentMethodId) || paymentMethodId <= 0) {
          return { ok: false as const, error: "Medio de pago inválido", status: 400 as const };
        }
        const [method] = await txDb.select().from(paymentMethodsTable).where(and(
          eq(paymentMethodsTable.id, paymentMethodId),
          eq(paymentMethodsTable.companyId, cid),
          eq(paymentMethodsTable.active, true),
        ));
        if (!method) return { ok: false as const, error: "Medio de pago no encontrado", status: 404 as const };
        paymentMethodName = method.name;
      }

      const type = debt.kind === "receivable" ? "income" : "expense";
      const movement = debt.kind === "receivable" ? "Cobro de" : "Pago de";
      const description = `${movement} deuda: ${debt.partyName} — ${debt.description}${note ? ` · ${note}` : ""}`;
      const [cashTransaction] = await txDb.insert(cashTransactionsTable).values({
        cashSessionId: session.id,
        type,
        category: debt.kind === "receivable" ? "debt_collection" : "debt_payment",
        description,
        amount,
        paymentMethodId,
        createdBy: typeof req.body.paidBy === "string" && req.body.paidBy.trim()
          ? req.body.paidBy.trim()
          : "Operador",
      }).returning();
      const [payment] = await txDb.insert(debtPaymentsTable).values({
        debtId: debt.id,
        cashTransactionId: cashTransaction.id,
      }).returning();

      const nextBalance = debt.balance - amount;
      const [updatedDebt] = await txDb.update(debtsTable).set({
        balance: nextBalance,
        status: nextBalance === 0 ? "paid" : "open",
        updatedAt: new Date(),
      }).where(and(eq(debtsTable.id, debt.id), eq(debtsTable.companyId, cid))).returning();

      if (type === "income") {
        await txDb.update(cashSessionsTable).set({
          totalIncome: sql`total_income + ${amount}`,
        }).where(eq(cashSessionsTable.id, session.id));
      } else {
        await txDb.update(cashSessionsTable).set({
          totalExpenses: sql`total_expenses + ${amount}`,
        }).where(eq(cashSessionsTable.id, session.id));
      }

      return {
        ok: true as const,
        payment,
        cashTransaction: {
          ...cashTransaction,
          createdAt: cashTransaction.createdAt.toISOString(),
          paymentMethodName,
        },
        debt: updatedDebt,
      };
    });

    if (!result.ok) return res.status(result.status).json({ error: result.error });
    return res.status(201).json(result);
  } catch (err) {
    req.log.error(err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
