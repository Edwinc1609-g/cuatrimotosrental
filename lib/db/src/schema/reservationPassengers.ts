import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { reservationsTable } from "./reservations";

export const reservationPassengersTable = sqliteTable("reservation_passengers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reservationId: integer("reservation_id").notNull().references(() => reservationsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  documentType: text("document_type").notNull().default("cedula"),
  documentNumber: text("document_number"),
  birthDate: text("birth_date"),
  phone: text("phone"),
  emergencyContact: text("emergency_contact"),
  emergencyPhone: text("emergency_phone"),
});

export const insertReservationPassengerSchema = createInsertSchema(reservationPassengersTable).omit({ id: true });
export type InsertReservationPassenger = z.infer<typeof insertReservationPassengerSchema>;
export type ReservationPassenger = typeof reservationPassengersTable.$inferSelect;
