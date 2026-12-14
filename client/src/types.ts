/** Copy of server/src/contracts.ts - keep in sync (a shared package would be the production approach). */
export type VisualizationType = "text" | "kpi" | "table" | "bar" | "line";

export interface ChartSpec {
  type: VisualizationType;
  xKey?: string;
  yKeys?: string[];
  /** For KPI cards: which column holds the headline value, and its unit. */
  valueKey?: string;
  unit?: "count" | "percent" | "currency";
}

export type Row = Record<string, string | number | null>;

export interface AnswerPayload {
  answer: string;
  intent: string;
  dataset: string[];
  columns: string[];
  rows: Row[];
  visualization: ChartSpec;
  /** The exact parameterised SQL that ran, for transparency/audit. */
  sql: string;
  params: Record<string, unknown>;
  planner: "mock" | "anthropic" | "mock-fallback";
}

export type ErrorCode =
  | "VALIDATION_ERROR" | "UNSUPPORTED_QUESTION" | "QUERY_REJECTED"
  | "QUERY_FAILED" | "AI_UNAVAILABLE" | "NOT_FOUND" | "INTERNAL_ERROR";

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; suggestions?: string[] } };
