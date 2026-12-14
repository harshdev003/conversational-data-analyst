import { z } from "zod";
import { CATALOG } from "../query/catalog.js";
import type { Planner, QueryPlan } from "./planner.js";

const PlanSchema = z.union([
  z.object({ templateId: z.string(), params: z.record(z.unknown()).default({}) }),
  z.object({ unsupported: z.literal(true), reason: z.string() }),
]);

/**
 * The LLM is asked to CHOOSE a template and fill its parameters - never to write SQL.
 * Its output is parsed, then validated again against the template's zod schema
 * by the service before anything touches the database.
 */
export class AnthropicPlanner implements Planner {
  readonly name = "anthropic" as const;

  constructor(private readonly apiKey: string, private readonly model: string, private readonly timeoutMs = 15_000) {}

  private systemPrompt(): string {
    const tools = CATALOG.map((t) => `- ${t.id}: ${t.description}`).join("\n");
    return `You route banking analytics questions to a fixed set of vetted queries.
Available query templates:
${tools}

Parameter conventions: segment is one of "Retail","SME","Corporate" or null; segments is an array of those;
limit is an integer 1-50; year is 2025 or 2026.
Reply with ONLY a JSON object, no prose:
{"templateId": "<id>", "params": {...}}  or  {"unsupported": true, "reason": "<short reason>"}
Never write SQL. If the question is not answerable by one template, mark it unsupported.`;
  }

  async plan(question: string): Promise<QueryPlan> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(this.timeoutMs),
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 300,
        system: this.systemPrompt(),
        messages: [{ role: "user", content: question }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API ${res.status}`);
    const body = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = body.content?.find((c) => c.type === "text")?.text ?? "";
    const json = text.match(/\{[\s\S]*\}/)?.[0];
    if (!json) throw new Error("LLM returned no JSON");
    const parsed = PlanSchema.parse(JSON.parse(json));
    return "unsupported" in parsed
      ? { kind: "unsupported", reason: parsed.reason }
      : { kind: "query", templateId: parsed.templateId, params: parsed.params };
  }
}
