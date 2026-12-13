import { pgTable, text, integer, serial, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tourRoutesTable } from "./tourRoutes";
import { motosTable } from "./motos";
import { alliancesTable } from "./alliances";
import { companiesTable } from "./companies";
import { usersTable } from "./users";

export const reservationsTable = pgTable("reservations", {
  id: serial("id").primaryKey(),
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
  totalPrice: numeric("total_price", { precision: 14, scale: 2, mode: "number" }).notNull(),
  paidAmount: numeric("paid_amount", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  commissionAmount: numeric("commission_amount", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  commissionPaid: boolean("commission_paid").notNull().default(false),
  commissionPaidAt: timestamp("commission_paid_at", { withTimezone: true, mode: "date" }),
  status: text("status").notNull().default("confirmed"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export const insertReservationSchema = createInsertSchema(reservationsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReservation = z.infer<typeof insertReservationSchema>;
export type Reservation = typeof reservationsTable.$inferSelect;
