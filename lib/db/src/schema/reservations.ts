import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tourRoutesTable } from "./tourRoutes";
import { motosTable } from "./motos";
import { alliancesTable } from "./alliances";
import { companiesTable } from "./companies";
import { usersTable } from "./users";

export const reservationsTable = sqliteTable("reservations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").references(() => companiesTable.id),
  reservationCode: text("reservation_code").notNull().unique(),
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email"),
  clientPhone: text("client_phone"),
  tourRouteId: integer("tour_route_id").notNull().references(() => tourRoutesTable.id),
  motoId: integer("moto_id").notNull().references(() => motosTable.id),
  allianceId: integer("alliance_id").references(() => alliancesTable.id),
  guideId: integer("guide_id").references(() => usersTable.id),
  date: text("date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  numPassengers: integer("num_passengers").notNull().default(1),
  totalPrice: real("total_price").notNull(),
  paidAmount: real("paid_amount").notNull().default(0),
  commissionAmount: real("commission_amount").notNull().default(0),
  commissionPaid: integer("commission_paid", { mode: "boolean" }).notNull().default(false),
  commissionPaidAt: integer("commission_paid_at", { mode: "timestamp" }),
  status: text("status").notNull().default("confirmed"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const insertReservationSchema = createInsertSchema(reservationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type Reservation = typeof reservationsTable.$inferSelect;
