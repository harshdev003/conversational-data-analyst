import type { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { seedDatabase } from "./seed.js";

// Loaded via require so bundlers/test runners (Vite strips the node: prefix) resolve the built-in correctly.
const { DatabaseSync: Sqlite } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

export interface Databases {
  /** Used only at startup for schema + seed. */
  admin: DatabaseSync;
  /** Read-only handle used for every user-driven query (defence in depth). */
  readOnly: DatabaseSync;
}

export function openDatabases(file: string): Databases {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const admin = new Sqlite(file);
  seedDatabase(admin);
  const readOnly = file === ":memory:" ? admin : new Sqlite(file, { readOnly: true });
  if (file === ":memory:") admin.exec("PRAGMA query_only = ON");
  return { admin, readOnly };
}
