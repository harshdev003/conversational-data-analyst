import { loadConfig } from "../config.js";
import { openDatabases } from "./connection.js";

const cfg = loadConfig();
const { admin } = openDatabases(cfg.DATABASE_FILE);
const counts = ["branches", "customers", "onboarding_applications", "transactions"].map((t) => {
  const row = admin.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number };
  return `${t}: ${row.n}`;
});
console.log(`Seeded ${cfg.DATABASE_FILE}\n  ${counts.join("\n  ")}`);
