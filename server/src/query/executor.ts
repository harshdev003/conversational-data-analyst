import type { DatabaseSync } from "node:sqlite";
import type { Row } from "../contracts.js";
import { AppError } from "../errors.js";
import { guardSql } from "./sqlGuard.js";

export interface QueryResult { columns: string[]; rows: Row[] }

export function runSafeQuery(db: DatabaseSync, sql: string, args: (string | number | null)[]): QueryResult {
  const guard = guardSql(sql);
  if (!guard.ok) throw new AppError("QUERY_REJECTED", `Query blocked by safety check: ${guard.reason}`, 400);
  try {
    const rows = db.prepare(sql).all(...args) as Row[];
    const columns = rows[0] ? Object.keys(rows[0]) : [];
    return { columns, rows };
  } catch (err) {
    console.error("[query] execution failed", err);
    throw new AppError("QUERY_FAILED", "The query could not be executed. Please try rephrasing.", 500);
  }
}
