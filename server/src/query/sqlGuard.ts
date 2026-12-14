/**
 * Last line of defence before anything reaches the database.
 * Even though the AI never writes SQL in this design (it only picks a vetted
 * template + typed params), every statement is still checked here.
 */
export const ALLOWED_TABLES = new Set(["branches", "customers", "onboarding_applications", "transactions"]);

const FORBIDDEN = /\b(insert|update|delete|drop|alter|create|attach|detach|pragma|replace|vacuum|reindex|truncate|grant|load_extension)\b/i;

export type GuardResult = { ok: true } | { ok: false; reason: string };

function stripLiteralsAndComments(sql: string): string {
  return sql
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/'(?:[^']|'')*'/g, "''");
}

export function guardSql(sql: string, maxLimit = 500): GuardResult {
  const cleaned = stripLiteralsAndComments(sql).trim().replace(/;\s*$/, "");
  if (!cleaned) return { ok: false, reason: "Empty query" };
  if (cleaned.includes(";")) return { ok: false, reason: "Multiple statements are not allowed" };
  if (!/^(select|with)\b/i.test(cleaned)) return { ok: false, reason: "Only SELECT queries are allowed" };
  const bad = cleaned.match(FORBIDDEN);
  if (bad) return { ok: false, reason: `Forbidden keyword: ${bad[0].toUpperCase()}` };

  const cteNames = new Set(
    [...cleaned.matchAll(/(?:with|,)\s*([a-z_][a-z0-9_]*)\s+as\s*\(/gi)].map((m) => m[1]!.toLowerCase()),
  );
  for (const m of cleaned.matchAll(/\b(?:from|join)\s+([a-z_][a-z0-9_."]*)/gi)) {
    const table = m[1]!.replace(/"/g, "").toLowerCase();
    if (table.startsWith("sqlite_") || table.includes(".")) {
      return { ok: false, reason: `Access to ${table} is not allowed` };
    }
    if (!ALLOWED_TABLES.has(table) && !cteNames.has(table)) {
      return { ok: false, reason: `Table not in allow-list: ${table}` };
    }
  }

  const limit = cleaned.match(/\blimit\s+(\d+|\?)\s*$/i);
  if (!limit) return { ok: false, reason: "Query must end with a LIMIT clause" };
  if (limit[1] !== "?" && Number(limit[1]) > maxLimit) {
    return { ok: false, reason: `LIMIT may not exceed ${maxLimit}` };
  }
  return { ok: true };
}
