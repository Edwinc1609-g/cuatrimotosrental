import { pgTable, text, integer, serial, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { cashSessionsTable } from "./cashSessions";
import { reservationsTable } from "./reservations";
import { alliancesTable } from "./alliances";
import { paymentMethodsTable } from "./paymentMethods";

export const cashTransactionsTable = pgTable("cash_transactions", {
  id: serial("id").primaryKey(),
  cashSessionId: integer("cash_session_id").notNull().references(() => cashSessionsTable.id),
  type: text("type").notNull(),
  category: text("category"),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2, mode: "number" }).notNull(),
  reservationId: integer("reservation_id").references(() => reservationsTable.id),
  allianceId: integer("alliance_id").references(() => alliancesTable.id),
  paymentMethodId: integer("payment_method_id").references(() => paymentMethodsTable.id),
  commissionAmount: numeric("commission_amount", { precision: 14, scale: 2, mode: "number" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
  createdBy: text("created_by"),
});

export const insertCashTransactionSchema = createInsertSchema(cashTransactionsTable).omit({ id: true, createdAt: true });
export type InsertCashTransaction = z.infer<typeof insertCashTransactionSchema>;
export type CashTransaction = typeof cashTransactionsTable.$inferSelect;
