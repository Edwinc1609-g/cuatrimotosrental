import { pgTable, integer, text, serial, numeric, boolean, timestamp } from "drizzle-orm/pg-core";

export const paquetesTable = pgTable("paquetes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  pricePerPerson: numeric("price_per_person", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  commissionPercent: numeric("commission_percent", { precision: 7, scale: 4, mode: "number" }).notNull().default(0),
  providerName: text("provider_name"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export const reservationPaquetesTable = pgTable("reservation_paquetes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  reservationId: integer("reservation_id").notNull(),
  paqueteId: integer("paquete_id").notNull(),
  numPersons: integer("num_persons").notNull().default(1),
  pricePerPerson: numeric("price_per_person", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  totalPrice: numeric("total_price", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  commissionPercent: numeric("commission_percent", { precision: 7, scale: 4, mode: "number" }).notNull().default(0),
  commissionAmount: numeric("commission_amount", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  providerAmount: numeric("provider_amount", { precision: 14, scale: 2, mode: "number" }).notNull().default(0),
  paidToProvider: boolean("paid_to_provider").notNull().default(false),
  paidToProviderAt: timestamp("paid_to_provider_at", { withTimezone: true, mode: "date" }),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export type Paquete = typeof paquetesTable.$inferSelect;
export type ReservationPaquete = typeof reservationPaquetesTable.$inferSelect;
