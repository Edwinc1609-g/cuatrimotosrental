import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";

export const liquidacionesTable = sqliteTable("liquidaciones", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull(),
  fromDate: text("from_date").notNull(),
  toDate: text("to_date").notNull(),
  totalIncome: real("total_income").notNull().default(0),
  totalCommissions: real("total_commissions").notNull().default(0),
  totalExpenses: real("total_expenses").notNull().default(0),
  net: real("net").notNull().default(0),
  sociosSnapshot: text("socios_snapshot").notNull().default("[]"),
  closedAt: integer("closed_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  closedBy: text("closed_by"),
});

export type Liquidacion = typeof liquidacionesTable.$inferSelect;
