import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import postgres from "postgres";

const args = process.argv.slice(2).filter((arg) => arg !== "--");
const sourcePath = args.find((arg) => !arg.startsWith("--"));

if (args.includes("--help") || !sourcePath) {
  console.log("Usage: pnpm --filter @workspace/db import-sqlite -- <sqlite-file> --confirm-empty-target");
  process.exit(args.includes("--help") ? 0 : 1);
}

if (!args.includes("--confirm-empty-target")) {
  throw new Error("Pass --confirm-empty-target only after confirming the PostgreSQL database is empty.");
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required.");
}

const sqlitePath = resolve(sourcePath);
if (!existsSync(sqlitePath)) {
  throw new Error(`SQLite source file does not exist: ${sqlitePath}`);
}

const quoteIdentifier = (identifier) => `"${identifier.replaceAll('"', '""')}"`;
const source = new DatabaseSync(sqlitePath, { readOnly: true });
const client = postgres(databaseUrl, {
  max: 1,
  connect_timeout: 10,
  prepare: false,
});

function convertValue(value, column) {
  if (value === null || value === undefined) return null;
  if (column.data_type === "boolean") return value === true || value === 1;
  if (column.data_type === "numeric" || column.data_type === "decimal") {
    return String(value);
  }
  if (column.data_type.startsWith("timestamp") && typeof value === "number") {
    const milliseconds = Math.abs(value) >= 1e12 ? value : value * 1000;
    const date = new Date(milliseconds);
    if (Number.isNaN(date.getTime())) {
      throw new Error(`Invalid timestamp value for column ${column.column_name}.`);
    }
    return date;
  }
  return value;
}

async function main() {
  source.exec("PRAGMA query_only = ON");
  const integrity = source.prepare("PRAGMA quick_check").all();
  if (integrity.length !== 1 || integrity[0].quick_check !== "ok") {
    throw new Error("SQLite source failed PRAGMA quick_check; import cancelled.");
  }

  const sourceTables = source
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    .all()
    .map((row) => row.name);

  const results = await client.begin(async (tx) => {
    const targetTables = await tx`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'
    `;
    const targetNames = new Set(
      targetTables
        .map((row) => row.table_name)
        .filter((name) => name !== "__drizzle_migrations"),
    );
    const unknownTables = sourceTables.filter((name) => !targetNames.has(name));
    if (unknownTables.length) {
      throw new Error(`SQLite tables have no PostgreSQL target: ${unknownTables.join(", ")}`);
    }

    for (const table of targetNames) {
      const countRows = await tx.unsafe(`SELECT count(*)::int AS count FROM ${quoteIdentifier(table)}`);
      if (countRows[0].count !== 0) {
        throw new Error(`PostgreSQL table ${table} is not empty; import cancelled.`);
      }
    }

    const foreignKeys = await tx`
      SELECT tc.table_name AS child, ccu.table_name AS parent
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
      JOIN information_schema.constraint_column_usage ccu
        ON ccu.constraint_name = tc.constraint_name AND ccu.constraint_schema = tc.constraint_schema
      WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.constraint_schema = current_schema()
    `;

    const tablesToImport = sourceTables.filter((name) => name !== "anticipos");
    const dependencies = new Map(tablesToImport.map((name) => [name, new Set()]));
    for (const { child, parent } of foreignKeys) {
      if (dependencies.has(child) && dependencies.has(parent)) {
        dependencies.get(child).add(parent);
      }
    }

    const orderedTables = [];
    while (orderedTables.length < tablesToImport.length) {
      const ready = tablesToImport.filter(
        (name) => !orderedTables.includes(name) &&
          [...dependencies.get(name)].every((dependency) => orderedTables.includes(dependency)),
      );
      if (!ready.length) {
        throw new Error("PostgreSQL foreign keys contain a cycle; import order cannot be determined safely.");
      }
      orderedTables.push(...ready);
    }

    const imported = [];
    for (const table of orderedTables) {
      const sourceColumns = source
        .prepare(`PRAGMA table_info(${quoteIdentifier(table)})`)
        .all()
        .map((column) => column.name);
      const targetColumns = await tx`
        SELECT column_name, data_type, is_generated
        FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = ${table}
        ORDER BY ordinal_position
      `;
      const targetColumnNames = new Set(targetColumns.map((column) => column.column_name));
      const unsupportedColumns = sourceColumns.filter((name) => !targetColumnNames.has(name));
      if (unsupportedColumns.length) {
        throw new Error(`Columns in SQLite ${table} have no PostgreSQL target: ${unsupportedColumns.join(", ")}`);
      }

      const columns = sourceColumns
        .map((name) => targetColumns.find((column) => column.column_name === name))
        .filter((column) => column.is_generated !== "ALWAYS");
      const rows = source.prepare(`SELECT * FROM ${quoteIdentifier(table)}`).all();

      for (let offset = 0; offset < rows.length; offset += 100) {
        const batch = rows.slice(offset, offset + 100);
        const values = [];
        const tuples = batch.map((row) => {
          const placeholders = columns.map((column) => {
            values.push(convertValue(row[column.column_name], column));
            return `$${values.length}`;
          });
          return `(${placeholders.join(", ")})`;
        });

        if (tuples.length) {
          const columnList = columns.map((column) => quoteIdentifier(column.column_name)).join(", ");
          await tx.unsafe(
            `INSERT INTO ${quoteIdentifier(table)} (${columnList}) VALUES ${tuples.join(", ")}`,
            values,
          );
        }
      }

      const [countRow] = await tx.unsafe(
        `SELECT count(*)::int AS count FROM ${quoteIdentifier(table)}`,
      );
      if (countRow.count !== rows.length) {
        throw new Error(`Row count mismatch for ${table}: SQLite=${rows.length}, PostgreSQL=${countRow.count}`);
      }
      imported.push({ table, count: rows.length });
    }

    for (const table of orderedTables) {
      const [sequence] = await tx`
        SELECT pg_get_serial_sequence(${table}, 'id') AS name
      `;
      if (!sequence.name) continue;
      const [maxRow] = await tx.unsafe(
        `SELECT max(${quoteIdentifier("id")}) AS max_id FROM ${quoteIdentifier(table)}`,
      );
      if (maxRow.max_id !== null) {
        await tx.unsafe(
          "SELECT setval($1::regclass, $2::bigint, true)",
          [sequence.name, maxRow.max_id],
        );
      }
    }

    const skippedAnticipos = sourceTables.includes("anticipos")
      ? source.prepare("SELECT count(*) AS count FROM anticipos").get().count
      : 0;
    return { imported, skippedAnticipos };
  });

  for (const { table, count } of results.imported) {
    console.log(`${table}: ${count} rows imported`);
  }
  console.log(`Historical anticipos preserved only in reservations: ${results.skippedAnticipos} rows skipped.`);
  console.log("SQLite import committed successfully.");
}

try {
  await main();
} finally {
  source.close();
  await client.end({ timeout: 5 });
}
