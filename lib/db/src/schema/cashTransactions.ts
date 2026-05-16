import { sqliteTable, text, real, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { cashSessionsTable } from "./cashSessions";
import { reservationsTable } from "./reservations";
import { alliancesTable } from "./alliances";
import { paymentMethodsTable } from "./paymentMethods";

export const cashTransactionsTable = sqliteTable("cash_transactions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  cashSessionId: integer("cash_session_id").notNull().references(() => cashSessionsTable.id),
  type: text("type").notNull(),
  category: text("category"),
  description: text("description").notNull(),
  amount: real("amount").notNull(),
  reservationId: integer("reservation_id").references(() => reservationsTable.id),
  allianceId: integer("alliance_id").references(() => alliancesTable.id),
  paymentMethodId: integer("payment_method_id").references(() => paymentMethodsTable.id),
  commissionAmount: real("commission_amount"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  createdBy: text("created_by"),
});

export const insertCashTransactionSchema = createInsertSchema(cashTransactionsTable).omit({ id: true, createdAt: true });
export type InsertCashTransaction = z.infer<typeof insertCashTransactionSchema>;
export type CashTransaction = typeof cashTransactionsTable.$inferSelect;
