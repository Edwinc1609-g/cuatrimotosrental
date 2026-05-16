import { defineConfig } from "drizzle-kit";
import path from "path";

const dbPath = process.env.DB_PATH || path.join(process.cwd(), "data", "quadtours.db");

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "turso",
  dbCredentials: {
    url: `file:${dbPath}`,
  },
});
