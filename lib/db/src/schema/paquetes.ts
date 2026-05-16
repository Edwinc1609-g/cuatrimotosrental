import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";

export const paquetesTable = sqliteTable("paquetes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  pricePerPerson: real("price_per_person").notNull().default(0),
  commissionPercent: real("commission_percent").notNull().default(0),
  providerName: text("provider_name"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export const reservationPaquetesTable = sqliteTable("reservation_paquetes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull(),
  reservationId: integer("reservation_id").notNull(),
  paqueteId: integer("paquete_id").notNull(),
  numPersons: integer("num_persons").notNull().default(1),
  pricePerPerson: real("price_per_person").notNull().default(0),
  totalPrice: real("total_price").notNull().default(0),
  commissionPercent: real("commission_percent").notNull().default(0),
  commissionAmount: real("commission_amount").notNull().default(0),
  providerAmount: real("provider_amount").notNull().default(0),
  paidToProvider: integer("paid_to_provider", { mode: "boolean" }).notNull().default(false),
  paidToProviderAt: integer("paid_to_provider_at", { mode: "timestamp" }),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export type Paquete = typeof paquetesTable.$inferSelect;
export type ReservationPaquete = typeof reservationPaquetesTable.$inferSelect;
