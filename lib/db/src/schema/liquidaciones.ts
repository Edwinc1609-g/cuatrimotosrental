import { pgTable, integer, text, serial, numeric, timestamp } from "drizzle-orm/pg-core";

export const liquidacionesTable = pgTable("liquidaciones", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  fromDate: text("from_date").notNull(),
  toDate: text("to_date").notNull(),
  totalIncome: numeric("total_income", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  totalCommissions: numeric("total_commissions", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  totalExpenses: numeric("total_expenses", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  net: numeric("net", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  sociosSnapshot: text("socios_snapshot").notNull().default("[]"),
  closedAt: timestamp("closed_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
  closedBy: text("closed_by"),
});

export type Liquidacion = typeof liquidacionesTable.$inferSelect;
