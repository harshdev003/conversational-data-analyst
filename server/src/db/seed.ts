import type { DatabaseSync } from "node:sqlite";
import { SCHEMA_SQL } from "./schema.js";

/** Deterministic PRNG so the synthetic dataset is identical on every machine. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BRANCHES = [
  ["Mumbai Central", "Mumbai", "West"], ["Andheri", "Mumbai", "West"],
  ["Connaught Place", "Delhi", "North"], ["Noida Sector 18", "Noida", "North"],
  ["Koramangala", "Bengaluru", "South"], ["T Nagar", "Chennai", "South"],
  ["Salt Lake", "Kolkata", "East"], ["Hitech City", "Hyderabad", "South"],
] as const;
const SEGMENTS = ["Retail", "SME", "Corporate"] as const;
const PRODUCTS = ["Savings Account", "Current Account", "Credit Card", "Business Loan", "Home Loan"] as const;
const CHANNELS = ["UPI", "NEFT", "RTGS", "Card", "Branch"] as const;
const FIRST = ["Aarav", "Diya", "Kabir", "Meera", "Rohan", "Isha", "Vikram", "Anaya", "Arjun", "Sara", "Neel", "Tara"];
const LAST = ["Sharma", "Iyer", "Khan", "Patel", "Das", "Reddy", "Mehta", "Nair", "Gupta", "Singh"];
const COMPANY = ["Traders", "Exports", "Foods", "Logistics", "Textiles", "Tech", "Pharma"];

export function seedDatabase(db: DatabaseSync): void {
  db.exec(SCHEMA_SQL);
  const existing = db.prepare("SELECT COUNT(*) AS n FROM branches").get() as { n: number };
  if (existing.n > 0) return;

  const rand = mulberry32(42);
  const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
  const date = (year: number, month: number) =>
    `${year}-${String(month).padStart(2, "0")}-${String(1 + Math.floor(rand() * 28)).padStart(2, "0")}`;

  db.exec("BEGIN");
  try {
    const insBranch = db.prepare("INSERT INTO branches (branch_id, name, city, region) VALUES (?, ?, ?, ?)");
    BRANCHES.forEach(([name, city, region], i) => insBranch.run(i + 1, name, city, region));

    const insCustomer = db.prepare(
      "INSERT INTO customers (customer_id, name, segment, branch_id, joined_on) VALUES (?, ?, ?, ?, ?)");
    const customers: { id: number; segment: string; branch: number }[] = [];
    for (let id = 1; id <= 200; id++) {
      const r = rand();
      const segment = r < 0.6 ? "Retail" : r < 0.9 ? "SME" : "Corporate";
      const name = segment === "Retail" ? `${pick(FIRST)} ${pick(LAST)}` : `${pick(LAST)} ${pick(COMPANY)} Pvt Ltd`;
      const branch = 1 + Math.floor(rand() * BRANCHES.length);
      insCustomer.run(id, name, segment, branch, date(2025, 1 + Math.floor(rand() * 12)));
      customers.push({ id, segment, branch });
    }

    // Branch-specific rejection bias so "highest rejection rate" has a real answer.
    const rejectBias = [0.12, 0.18, 0.25, 0.3, 0.1, 0.15, 0.35, 0.2];
    const insApp = db.prepare(`INSERT INTO onboarding_applications
      (application_id, customer_id, branch_id, segment, product, status, submitted_on) VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (let id = 1; id <= 600; id++) {
      const c = pick(customers);
      const r = rand();
      const status = r < rejectBias[c.branch - 1]! ? "Rejected" : r < 0.9 ? "Approved" : "Pending";
      insApp.run(id, c.id, c.branch, c.segment, pick(PRODUCTS), status, date(2026, 1 + Math.floor(rand() * 12)));
    }

    const insTx = db.prepare(
      "INSERT INTO transactions (transaction_id, customer_id, amount, channel, transacted_on) VALUES (?, ?, ?, ?, ?)");
    for (let id = 1; id <= 3000; id++) {
      const c = pick(customers);
      const scale = c.segment === "Retail" ? 20_000 : c.segment === "SME" ? 250_000 : 2_000_000;
      const amount = Math.round((0.05 + rand()) * scale * 100) / 100;
      insTx.run(id, c.id, amount, pick(CHANNELS), date(2026, 1 + Math.floor(rand() * 12)));
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
