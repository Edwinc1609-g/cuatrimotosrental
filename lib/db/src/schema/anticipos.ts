import { pgTable, integer, serial, numeric, text, timestamp } from "drizzle-orm/pg-core";
import { reservationsTable } from "./reservations";
import { paymentMethodsTable } from "./paymentMethods";
import { cashTransactionsTable } from "./cashTransactions";

export const anticiposTable = pgTable("anticipos", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  reservationId: integer("reservation_id").notNull().references(() => reservationsTable.id),
  amount: numeric("amount", { precision: 14, scale: 2, mode: "number" }).notNull(),
  paymentMethodId: integer("payment_method_id").references(() => paymentMethodsTable.id),
  description: text("description"),
  paidBy: text("paid_by"),
  cashTransactionId: integer("cash_transaction_id").references(() => cashTransactionsTable.id),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export type Anticipo = typeof anticiposTable.$inferSelect;
