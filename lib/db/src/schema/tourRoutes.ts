import { pgTable, text, integer, serial, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const tourRoutesTable = pgTable("tour_routes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  name: text("name").notNull(),
  description: text("description"),
  durationMinutes: integer("duration_minutes").notNull(),
  priceBase: numeric("price_base", { precision: 14, scale: 2, mode: "number" }).notNull(),
  difficulty: text("difficulty").notNull().default("medium"),
  maxPassengers: integer("max_passengers").notNull().default(1),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export const insertTourRouteSchema = createInsertSchema(tourRoutesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTourRoute = z.infer<typeof insertTourRouteSchema>;
export type TourRoute = typeof tourRoutesTable.$inferSelect;
