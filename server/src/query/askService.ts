import type { DatabaseSync } from "node:sqlite";
import type { AnswerPayload } from "../contracts.js";
import { AppError } from "../errors.js";
import type { Planner, QueryPlan } from "../ai/planner.js";
import { MockPlanner } from "../ai/mockPlanner.js";
import { CATALOG, findTemplate } from "./catalog.js";
import { runSafeQuery } from "./executor.js";

export const EXAMPLE_QUESTIONS = [
  "Show monthly onboarding applications by customer segment",
  "Which branches have the highest rejection rate?",
  "Compare retail and SME onboarding volumes",
  "Show the top five customers by transaction value",
  "What is the SME approval rate?",
  "Show monthly transaction value for Corporate customers",
  "How many customers does each branch have?",
];

export class AskService {
  private readonly fallback = new MockPlanner();

  constructor(private readonly db: DatabaseSync, private readonly planner: Planner) {}

  async ask(question: string): Promise<AnswerPayload> {
    let plan: QueryPlan;
    let plannerName: AnswerPayload["planner"] = this.planner.name;
    try {
      plan = await this.planner.plan(question);
    } catch (err) {
      if (this.planner.name === "mock") throw err;
      console.warn("[ask] LLM planner failed, using offline planner:", (err as Error).message);
      plan = await this.fallback.plan(question);
      plannerName = "mock-fallback";
    }

    if (plan.kind === "unsupported") {
      throw new AppError("UNSUPPORTED_QUESTION", plan.reason, 422, EXAMPLE_QUESTIONS.slice(0, 4));
    }

    const template = findTemplate(plan.templateId);
    if (!template) {
      throw new AppError("UNSUPPORTED_QUESTION", "The planner chose an unknown dataset query.", 422, EXAMPLE_QUESTIONS.slice(0, 4));
    }

    const params = template.params.safeParse(plan.params);
    if (!params.success) {
      throw new AppError("VALIDATION_ERROR", `Could not understand the filters in that question: ${params.error.issues[0]?.message}`, 422);
    }

    const { sql, args } = template.build(params.data);
    const { columns, rows } = runSafeQuery(this.db, sql, args);

    return {
      answer: template.summarize(rows, params.data),
      intent: template.id,
      dataset: template.datasets,
      columns,
      rows,
      visualization: template.visualization,
      sql,
      params: params.data as Record<string, unknown>,
      planner: plannerName,
    };
  }

  catalog() {
    return CATALOG.map((t) => ({ id: t.id, description: t.description, datasets: t.datasets }));
  }
}
