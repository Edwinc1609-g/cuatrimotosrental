import { pgTable, text, integer, serial, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const cashSessionsTable = pgTable("cash_sessions", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  openedAt: timestamp("opened_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
  closedAt: timestamp("closed_at", { withTimezone: true, mode: "date" }),
  openingBalance: numeric("opening_balance", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  closingBalance: numeric("closing_balance", { precision: 14, scale: 2, mode: "number" }),
  totalIncome: numeric("total_income", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  totalExpenses: numeric("total_expenses", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  notes: text("notes"),
  status: text("status").notNull().default("open"),
  openedBy: text("opened_by").notNull(),
  closedBy: text("closed_by"),
});

export const insertCashSessionSchema = createInsertSchema(cashSessionsTable).omit({ id: true, openedAt: true });
export type InsertCashSession = z.infer<typeof insertCashSessionSchema>;
export type CashSession = typeof cashSessionsTable.$inferSelect;
