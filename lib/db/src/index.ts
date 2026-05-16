import { drizzle } from "drizzle-orm/sqlite-proxy";
import { DatabaseSync } from "node:sqlite";
import * as schema from "./schema";
import path from "path";
import fs from "fs";

const dbPath = process.env.DB_PATH || path.join(process.cwd(), "data", "quadtours.db");

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlite = new DatabaseSync(dbPath);
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");

export const db = drizzle(
  async (sql: string, params: any[], method: string) => {
    const stmt = sqlite.prepare(sql);
    try {
      if (method === "run") {
        stmt.run(...params);
        return { rows: [] };
      }
      if (method === "get") {
        const row = stmt.get(...params) as Record<string, unknown> | undefined;
        return { rows: row ? Object.values(row) : [] };
      }
      const rows = stmt.all(...params) as Record<string, unknown>[];
      return { rows: rows.map((r) => Object.values(r)) };
    } catch (err) {
      console.error("SQLite error:", err, "\nSQL:", sql, "\nParams:", params);
      throw err;
    }
  },
  { schema, logger: false },
);

export * from "./schema";
