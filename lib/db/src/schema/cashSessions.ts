import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const cashSessionsTable = sqliteTable("cash_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companiesTable.id),
  openedAt: integer("opened_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  closedAt: integer("closed_at", { mode: "timestamp" }),
  openingBalance: real("opening_balance").notNull().default(0),
  closingBalance: real("closing_balance"),
  totalIncome: real("total_income").notNull().default(0),
  totalExpenses: real("total_expenses").notNull().default(0),
  notes: text("notes"),
  status: text("status").notNull().default("open"),
  openedBy: text("opened_by").notNull(),
  closedBy: text("closed_by"),
});

export const insertCashSessionSchema = createInsertSchema(cashSessionsTable).omit({ id: true, openedAt: true });
export type InsertCashSession = z.infer<typeof insertCashSessionSchema>;
export type CashSession = typeof cashSessionsTable.$inferSelect;
