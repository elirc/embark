/**
 * SQLite connection for server code (route handlers, server actions, scripts).
 *
 * Opens ./data/hoist.db (creating the folder if needed), enables WAL and foreign keys, and
 * applies pending migrations from ./drizzle on first use, so a fresh clone needs no setup.
 * One connection per process; it survives Next.js hot reloads through `globalThis`.
 *
 * Never import this from client components. (It has no `server-only` guard so that tsx
 * scripts such as `npm run db:migrate` can use it.)
 */
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

export const DB_PATH = process.env.HOIST_DB_PATH ?? path.join(process.cwd(), "data", "hoist.db");
export const MIGRATIONS_DIR = path.join(process.cwd(), "drizzle");

export type Db = BetterSQLite3Database<typeof schema>;

interface DbHandle {
  sqlite: Database.Database;
  db: Db;
}

const globalForDb = globalThis as typeof globalThis & { __hoistDb?: DbHandle };

/** Open a database at `file` (":memory:" for tests) and bring it up to the latest migration. */
export function openDb(file: string = DB_PATH): DbHandle {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: MIGRATIONS_DIR });
  return { sqlite, db };
}

/** The shared connection for this process. */
export function getDb(): Db {
  globalForDb.__hoistDb ??= openDb();
  return globalForDb.__hoistDb.db;
}

/** Close the shared connection (scripts and tests). */
export function closeDb(): void {
  globalForDb.__hoistDb?.sqlite.close();
  globalForDb.__hoistDb = undefined;
}

export { schema };
