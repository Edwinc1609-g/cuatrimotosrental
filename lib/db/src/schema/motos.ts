import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

export const motosTable = sqliteTable("motos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companiesTable.id),
  name: text("name").notNull(),
  plate: text("plate").notNull(),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  year: integer("year"),
  color: text("color"),
  status: text("status").notNull().default("available"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const insertMotoSchema = createInsertSchema(motosTable).omit({ id: true, createdAt: true });
export type InsertMoto = z.infer<typeof insertMotoSchema>;
export type Moto = typeof motosTable.$inferSelect;
