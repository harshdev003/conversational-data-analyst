import { z } from "zod";
import type { ChartSpec, Row } from "../contracts.js";

/**
 * The AI can only choose from these vetted, parameterised queries.
 * Each entry declares its own zod parameter schema, so whatever the planner
 * (mock or LLM) proposes is validated before it is bound to SQL placeholders.
 */
const Segment = z.enum(["Retail", "SME", "Corporate"]);
const Limit = z.coerce.number().int().min(1).max(50);
const Year = z.coerce.number().int().min(2025).max(2026);

export interface QueryTemplate<P extends z.ZodTypeAny = z.ZodTypeAny> {
  id: string;
  description: string;
  datasets: string[];
  params: P;
  build: (p: z.infer<P>) => { sql: string; args: (string | number | null)[] };
  visualization: ChartSpec;
  summarize: (rows: Row[], p: z.infer<P>) => string;
}

const inr = (n: unknown) =>
  `₹${Number(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

function define<P extends z.ZodTypeAny>(t: QueryTemplate<P>): QueryTemplate<P> {
  return t;
}

export const CATALOG = [
  define({
    id: "monthly_applications_by_segment",
    description: "Monthly count of onboarding applications, split by customer segment (Retail/SME/Corporate).",
    datasets: ["onboarding_applications"],
    params: z.object({ year: Year.default(2026) }),
    build: (p) => ({
      sql: `SELECT substr(submitted_on, 1, 7) AS month,
  SUM(CASE WHEN segment = 'Retail' THEN 1 ELSE 0 END) AS Retail,
  SUM(CASE WHEN segment = 'SME' THEN 1 ELSE 0 END) AS SME,
  SUM(CASE WHEN segment = 'Corporate' THEN 1 ELSE 0 END) AS Corporate
FROM onboarding_applications
WHERE substr(submitted_on, 1, 4) = ?
GROUP BY month ORDER BY month LIMIT 24`,
      args: [String(p.year)],
    }),
    visualization: { type: "line", xKey: "month", yKeys: ["Retail", "SME", "Corporate"] },
    summarize: (rows, p) => {
      if (!rows.length) return `No onboarding applications found for ${p.year}.`;
      const total = rows.reduce((s, r) => s + Number(r.Retail) + Number(r.SME) + Number(r.Corporate), 0);
      return `${total} onboarding applications across ${rows.length} months of ${p.year}, broken down by segment.`;
    },
  }),
  define({
    id: "branch_rejection_rate",
    description: "Branches ranked by onboarding application rejection rate (highest first).",
    datasets: ["onboarding_applications", "branches"],
    params: z.object({ limit: Limit.default(8) }),
    build: (p) => ({
      sql: `SELECT b.name AS branch, b.city AS city,
  COUNT(*) AS applications,
  SUM(CASE WHEN a.status = 'Rejected' THEN 1 ELSE 0 END) AS rejected,
  ROUND(100.0 * SUM(CASE WHEN a.status = 'Rejected' THEN 1 ELSE 0 END) / COUNT(*), 1) AS rejection_rate_pct
FROM onboarding_applications a JOIN branches b ON b.branch_id = a.branch_id
GROUP BY b.branch_id ORDER BY rejection_rate_pct DESC LIMIT ?`,
      args: [p.limit],
    }),
    visualization: { type: "bar", xKey: "branch", yKeys: ["rejection_rate_pct"], unit: "percent" },
    summarize: (rows) => {
      const top = rows[0];
      return top
        ? `${top.branch} (${top.city}) has the highest rejection rate at ${top.rejection_rate_pct}% (${top.rejected} of ${top.applications} applications).`
        : "No applications found.";
    },
  }),
  define({
    id: "segment_onboarding_comparison",
    description: "Compare onboarding application volumes and approval rates between customer segments.",
    datasets: ["onboarding_applications"],
    params: z.object({ segments: z.array(Segment).min(1).max(3).default(["Retail", "SME"]) }),
    build: (p) => ({
      sql: `SELECT segment, COUNT(*) AS applications,
  SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) AS approved,
  ROUND(100.0 * SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) / COUNT(*), 1) AS approval_rate_pct
FROM onboarding_applications
WHERE segment IN (${p.segments.map(() => "?").join(", ")})
GROUP BY segment ORDER BY applications DESC LIMIT 10`,
      args: [...p.segments],
    }),
    visualization: { type: "bar", xKey: "segment", yKeys: ["applications", "approved"] },
    summarize: (rows) =>
      rows.length
        ? rows.map((r) => `${r.segment}: ${r.applications} applications (${r.approval_rate_pct}% approved)`).join("; ") + "."
        : "No applications found for those segments.",
  }),
  define({
    id: "top_customers_by_transaction_value",
    description: "Top N customers ranked by total transaction value, optionally filtered by segment.",
    datasets: ["transactions", "customers"],
    params: z.object({ limit: Limit.default(5), segment: Segment.nullable().default(null) }),
    build: (p) => ({
      sql: `SELECT c.name AS customer, c.segment AS segment,
  COUNT(t.transaction_id) AS transactions, ROUND(SUM(t.amount), 2) AS total_value
FROM transactions t JOIN customers c ON c.customer_id = t.customer_id
WHERE (? IS NULL OR c.segment = ?)
GROUP BY c.customer_id ORDER BY total_value DESC LIMIT ?`,
      args: [p.segment, p.segment, p.limit],
    }),
    visualization: { type: "bar", xKey: "customer", yKeys: ["total_value"], unit: "currency" },
    summarize: (rows, p) => {
      const top = rows[0];
      return top
        ? `Top ${rows.length}${p.segment ? ` ${p.segment}` : ""} customers by transaction value. #1 is ${top.customer} with ${inr(top.total_value)}.`
        : "No transactions found.";
    },
  }),
  define({
    id: "monthly_transaction_value",
    description: "Total transaction value per month, optionally filtered by segment.",
    datasets: ["transactions", "customers"],
    params: z.object({ segment: Segment.nullable().default(null) }),
    build: (p) => ({
      sql: `SELECT substr(t.transacted_on, 1, 7) AS month, ROUND(SUM(t.amount), 2) AS total_value, COUNT(*) AS transactions
FROM transactions t JOIN customers c ON c.customer_id = t.customer_id
WHERE (? IS NULL OR c.segment = ?)
GROUP BY month ORDER BY month LIMIT 24`,
      args: [p.segment, p.segment],
    }),
    visualization: { type: "line", xKey: "month", yKeys: ["total_value"], unit: "currency" },
    summarize: (rows, p) => {
      const total = rows.reduce((s, r) => s + Number(r.total_value), 0);
      return `${p.segment ?? "All"} transaction value totals ${inr(total)} over ${rows.length} months.`;
    },
  }),
  define({
    id: "approval_rate_kpi",
    description: "Single headline KPI: overall onboarding approval rate, optionally for one segment.",
    datasets: ["onboarding_applications"],
    params: z.object({ segment: Segment.nullable().default(null) }),
    build: (p) => ({
      sql: `SELECT ROUND(100.0 * SUM(CASE WHEN status = 'Approved' THEN 1 ELSE 0 END) / COUNT(*), 1) AS approval_rate_pct,
  COUNT(*) AS applications
FROM onboarding_applications WHERE (? IS NULL OR segment = ?) LIMIT 1`,
      args: [p.segment, p.segment],
    }),
    visualization: { type: "kpi", valueKey: "approval_rate_pct", unit: "percent" },
    summarize: (rows, p) =>
      `The ${p.segment ? `${p.segment} ` : ""}onboarding approval rate is ${rows[0]?.approval_rate_pct ?? 0}% across ${rows[0]?.applications ?? 0} applications.`,
  }),
  define({
    id: "customers_by_branch",
    description: "Number of customers per branch, with region and segment mix.",
    datasets: ["customers", "branches"],
    params: z.object({}),
    build: () => ({
      sql: `SELECT b.name AS branch, b.region AS region, COUNT(*) AS customers,
  SUM(CASE WHEN c.segment = 'Retail' THEN 1 ELSE 0 END) AS retail,
  SUM(CASE WHEN c.segment = 'SME' THEN 1 ELSE 0 END) AS sme,
  SUM(CASE WHEN c.segment = 'Corporate' THEN 1 ELSE 0 END) AS corporate
FROM customers c JOIN branches b ON b.branch_id = c.branch_id
GROUP BY b.branch_id ORDER BY customers DESC LIMIT 50`,
      args: [],
    }),
    visualization: { type: "table" },
    summarize: (rows) =>
      rows[0] ? `${rows[0].branch} serves the most customers (${rows[0].customers}).` : "No customers found.",
  }),
] as const;

export type TemplateId = (typeof CATALOG)[number]["id"];

export function findTemplate(id: string): QueryTemplate | undefined {
  return (CATALOG as unknown as readonly QueryTemplate[]).find((t) => t.id === id);
}
