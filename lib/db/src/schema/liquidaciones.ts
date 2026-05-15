import { pgTable, serial, integer, text, real, timestamp, date } from "drizzle-orm/pg-core";

export const liquidacionesTable = pgTable("liquidaciones", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  totalIncome: real("total_income").notNull().default(0),
  totalCommissions: real("total_commissions").notNull().default(0),
  totalExpenses: real("total_expenses").notNull().default(0),
  net: real("net").notNull().default(0),
  sociosSnapshot: text("socios_snapshot").notNull().default("[]"),
  closedAt: timestamp("closed_at").notNull().defaultNow(),
  closedBy: text("closed_by"),
});

export type Liquidacion = typeof liquidacionesTable.$inferSelect;
