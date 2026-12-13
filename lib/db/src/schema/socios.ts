import { pgTable, integer, text, serial, numeric, boolean, timestamp } from "drizzle-orm/pg-core";

export const sociosTable = pgTable("socios", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  name: text("name").notNull(),
  percentage: numeric("percentage", { precision: 7, scale: 4, mode: "number" }).notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export type Socio = typeof sociosTable.$inferSelect;
