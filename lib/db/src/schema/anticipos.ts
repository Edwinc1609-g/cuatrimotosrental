import { sqliteTable, integer, real, text } from "drizzle-orm/sqlite-core";
import { reservationsTable } from "./reservations";
import { paymentMethodsTable } from "./paymentMethods";
import { cashTransactionsTable } from "./cashTransactions";

export const anticiposTable = sqliteTable("anticipos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull(),
  reservationId: integer("reservation_id").notNull().references(() => reservationsTable.id),
  amount: real("amount").notNull(),
  paymentMethodId: integer("payment_method_id").references(() => paymentMethodsTable.id),
  description: text("description"),
  paidBy: text("paid_by"),
  cashTransactionId: integer("cash_transaction_id").references(() => cashTransactionsTable.id),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export type Anticipo = typeof anticiposTable.$inferSelect;
