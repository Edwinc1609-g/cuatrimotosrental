import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { motosTable } from "./motos";

export const maintenanceRecordsTable = sqliteTable("maintenance_records", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  motoId: integer("moto_id").notNull().references(() => motosTable.id),
  type: text("type").notNull().default("preventive"),
  title: text("title").notNull(),
  description: text("description"),
  status: text("status").notNull().default("pending"),
  priority: text("priority").notNull().default("medium"),
  cost: real("cost"),
  scheduledDate: text("scheduled_date"),
  completedDate: text("completed_date"),
  technicianName: text("technician_name"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const insertMaintenanceRecordSchema = createInsertSchema(maintenanceRecordsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMaintenanceRecord = z.infer<typeof insertMaintenanceRecordSchema>;
export type MaintenanceRecord = typeof maintenanceRecordsTable.$inferSelect;
