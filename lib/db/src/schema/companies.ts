import { pgTable, text, serial, boolean, timestamp } from "drizzle-orm/pg-core";

export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true, mode: "date" }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().$defaultFn(() => new Date()),
});

export type Company = typeof companiesTable.$inferSelect;
