import { describe, expect, it } from "vitest";
import { guardSql } from "../src/query/sqlGuard.js";
import { CATALOG } from "../src/query/catalog.js";

describe("guardSql", () => {
  it("accepts a simple SELECT with a LIMIT", () => {
    expect(guardSql("SELECT name FROM branches LIMIT 10")).toEqual({ ok: true });
  });

  it.each([
    ["DROP TABLE customers", "Only SELECT"],
    ["SELECT * FROM customers LIMIT 5; DELETE FROM customers", "Multiple statements"],
    ["SELECT * FROM sqlite_master LIMIT 5", "sqlite_master"],
    ["SELECT * FROM users LIMIT 5", "allow-list"],
    ["SELECT * FROM customers", "LIMIT"],
    ["SELECT * FROM customers LIMIT 100000", "may not exceed"],
    ["WITH x AS (SELECT 1) DELETE FROM customers LIMIT 1", "DELETE"],
  ])("rejects %s", (sql, reason) => {
    const r = guardSql(sql);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain(reason);
  });

  it("is not fooled by keywords inside string literals", () => {
    expect(guardSql("SELECT name FROM branches WHERE name = 'drop table' LIMIT 1")).toEqual({ ok: true });
  });

  it("passes every vetted template in the catalog", () => {
    for (const t of CATALOG) {
      const { sql } = t.build(t.params.parse({}) as never);
      expect(guardSql(sql), t.id).toEqual({ ok: true });
    }
  });
});
