/** A plan is the ONLY thing an AI component may produce: a template id + raw params. */
export type QueryPlan =
  | { kind: "query"; templateId: string; params: Record<string, unknown> }
  | { kind: "unsupported"; reason: string };

export interface Planner {
  readonly name: "mock" | "anthropic";
  plan(question: string): Promise<QueryPlan>;
}
