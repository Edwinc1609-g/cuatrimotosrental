import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to connect to PostgreSQL.");
}

const poolSize = Number(process.env.DB_POOL_MAX ?? "10");
if (!Number.isInteger(poolSize) || poolSize < 1 || poolSize > 50) {
  throw new Error("DB_POOL_MAX must be an integer between 1 and 50.");
}

export const client = postgres(databaseUrl, {
  max: poolSize,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
});

export const db = drizzle(client, { schema });

export * from "./schema";
