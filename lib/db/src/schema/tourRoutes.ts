import { pgTable, serial, text, integer, real, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const tourRoutesTable = pgTable("tour_routes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").references(() => companiesTable.id),
  name: text("name").notNull(),
  description: text("description"),
  durationMinutes: integer("duration_minutes").notNull(),
  priceBase: real("price_base").notNull(),
  difficulty: text("difficulty").notNull().default("medium"),
  maxPassengers: integer("max_passengers").notNull().default(1),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertTourRouteSchema = createInsertSchema(tourRoutesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTourRoute = z.infer<typeof insertTourRouteSchema>;
export type TourRoute = typeof tourRoutesTable.$inferSelect;
