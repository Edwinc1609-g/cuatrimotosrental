import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const tourRoutesTable = sqliteTable("tour_routes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companiesTable.id),
  name: text("name").notNull(),
  description: text("description"),
  durationMinutes: integer("duration_minutes").notNull(),
  priceBase: real("price_base").notNull(),
  difficulty: text("difficulty").notNull().default("medium"),
  maxPassengers: integer("max_passengers").notNull().default(1),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const insertTourRouteSchema = createInsertSchema(tourRoutesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTourRoute = z.infer<typeof insertTourRouteSchema>;
export type TourRoute = typeof tourRoutesTable.$inferSelect;
