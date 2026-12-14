import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { MockPlanner } from "../src/ai/mockPlanner.js";
import type { Planner } from "../src/ai/planner.js";
import { openDatabases } from "../src/db/connection.js";

let app: ReturnType<typeof createApp>;
beforeAll(() => {
  const { readOnly } = openDatabases(":memory:");
  app = createApp(readOnly, new MockPlanner(), "http://localhost:5173");
});

describe("POST /api/ask", () => {
  it("answers the brief's example questions end-to-end", async () => {
    const res = await request(app).post("/api/ask").send({ question: "Which branches have the highest rejection rate?" });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.intent).toBe("branch_rejection_rate");
    expect(res.body.data.visualization.type).toBe("bar");
    const rates = res.body.data.rows.map((r: { rejection_rate_pct: number }) => r.rejection_rate_pct);
    expect(rates).toEqual([...rates].sort((a, b) => b - a));
  });

  it("extracts the limit from 'top five'", async () => {
    const res = await request(app).post("/api/ask").send({ question: "Show the top five customers by transaction value" });
    expect(res.body.data.rows).toHaveLength(5);
  });

  it("returns a structured 422 with suggestions for unanswerable questions", async () => {
    const res = await request(app).post("/api/ask").send({ question: "What's the weather in Paris?" });
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({ ok: false, error: { code: "UNSUPPORTED_QUESTION" } });
    expect(res.body.error.suggestions.length).toBeGreaterThan(0);
  });

  it("validates input", async () => {
    const res = await request(app).post("/api/ask").send({ question: "" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("rejects AI-proposed params that fail the template schema", async () => {
    const evil: Planner = {
      name: "anthropic",
      plan: async () => ({ kind: "query", templateId: "top_customers_by_transaction_value", params: { limit: "5; DROP TABLE customers" } }),
    };
    const { readOnly } = openDatabases(":memory:");
    const res = await request(createApp(readOnly, evil, "*")).post("/api/ask").send({ question: "top customers" });
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("falls back to the offline planner when the LLM is down", async () => {
    const down: Planner = { name: "anthropic", plan: async () => { throw new Error("timeout"); } };
    const { readOnly } = openDatabases(":memory:");
    const res = await request(createApp(readOnly, down, "*")).post("/api/ask").send({ question: "Compare retail and SME onboarding volumes" });
    expect(res.status).toBe(200);
    expect(res.body.data.planner).toBe("mock-fallback");
  });
});
