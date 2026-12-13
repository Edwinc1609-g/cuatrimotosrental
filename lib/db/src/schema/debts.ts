import { pgTable, text, integer, serial, numeric, timestamp, index } from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";
import { clientsTable } from "./clients";
import { cashTransactionsTable } from "./cashTransactions";

export const debtsTable = pgTable("debts", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companiesTable.id),
  kind: text("kind").notNull(),
  clientId: integer("client_id").references(() => clientsTable.id),
  partyName: text("party_name").notNull(),
  description: text("description").notNull(),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2, mode: "number" }).notNull(),
  balance: numeric("balance", { precision: 14, scale: 2, mode: "number" }).notNull(),
  dueDate: text("due_date"),
  status: text("status").notNull().default("open"),
  createdBy: text("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
}, table => ({
  companyKindIdx: index("debts_company_kind_idx").on(table.companyId, table.kind),
}));

export const debtPaymentsTable = pgTable("debt_payments", {
  id: serial("id").primaryKey(),
  debtId: integer("debt_id").notNull().references(() => debtsTable.id),
  cashTransactionId: integer("cash_transaction_id").notNull().unique().references(() => cashTransactionsTable.id),
});

export type Debt = typeof debtsTable.$inferSelect;
export type DebtPayment = typeof debtPaymentsTable.$inferSelect;
