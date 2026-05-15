import { pgTable, serial, integer, text, real, boolean, timestamp } from "drizzle-orm/pg-core";

export const paquetesTable = pgTable("paquetes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  pricePerPerson: real("price_per_person").notNull().default(0),
  commissionPercent: real("commission_percent").notNull().default(0),
  providerName: text("provider_name"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const reservationPaquetesTable = pgTable("reservation_paquetes", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  reservationId: integer("reservation_id").notNull(),
  paqueteId: integer("paquete_id").notNull(),
  numPersons: integer("num_persons").notNull().default(1),
  pricePerPerson: real("price_per_person").notNull().default(0),
  totalPrice: real("total_price").notNull().default(0),
  commissionPercent: real("commission_percent").notNull().default(0),
  commissionAmount: real("commission_amount").notNull().default(0),
  providerAmount: real("provider_amount").notNull().default(0),
  paidToProvider: boolean("paid_to_provider").notNull().default(false),
  paidToProviderAt: timestamp("paid_to_provider_at"),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Paquete = typeof paquetesTable.$inferSelect;
export type ReservationPaquete = typeof reservationPaquetesTable.$inferSelect;
