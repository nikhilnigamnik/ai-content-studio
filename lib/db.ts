import fs from "node:fs";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { DATA_PATHS, MIGRATIONS_DIR } from "@/config/paths";

import * as coreSchema from "./db-schema";
import * as platformSchema from "./db-schema-platform";

const schema = { ...coreSchema, ...platformSchema };

function createDb() {
  fs.mkdirSync(DATA_PATHS.root, { recursive: true });
  const sqlite = new Database(DATA_PATHS.database);
  // The web app and the worker are separate processes sharing one file
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("foreign_keys = ON");
  const instance = drizzle(sqlite, { schema });
  migrate(instance, { migrationsFolder: MIGRATIONS_DIR });
  return instance;
}

export type StudioDb = ReturnType<typeof createDb>;

const globalForDb = globalThis as unknown as { studioDb?: StudioDb };

export const db: StudioDb = globalForDb.studioDb ?? createDb();
globalForDb.studioDb = db;
