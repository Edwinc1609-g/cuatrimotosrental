import { sqliteTable, integer, text, real } from "drizzle-orm/sqlite-core";

export const sociosTable = sqliteTable("socios", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  companyId: integer("company_id").notNull(),
  name: text("name").notNull(),
  percentage: real("percentage").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull().$defaultFn(() => new Date()),
});

export type Socio = typeof sociosTable.$inferSelect;
