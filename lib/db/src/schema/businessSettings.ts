import { pgTable, text, integer, serial, timestamp } from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";

export const businessSettingsTable = pgTable("business_settings", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  name: text("name").notNull().default("QuadTours"),
  legalName: text("legal_name"),
  nit: text("nit"),
  address: text("address"),
  city: text("city"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  logoUrl: text("logo_url"),
  colorNoPago: text("color_no_pago").notNull().default("#ef4444"),
  colorAnticipo: text("color_anticipo").notNull().default("#f59e0b"),
  colorPagado: text("color_pagado").notNull().default("#22c55e"),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export type BusinessSettings = typeof businessSettingsTable.$inferSelect;
