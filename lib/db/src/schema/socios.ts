import { pgTable, serial, integer, text, real, boolean, timestamp } from "drizzle-orm/pg-core";

export const sociosTable = pgTable("socios", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull(),
  name: text("name").notNull(),
  percentage: real("percentage").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Socio = typeof sociosTable.$inferSelect;
