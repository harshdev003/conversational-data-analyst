import type { Planner, QueryPlan } from "./planner.js";

const SEGMENTS = ["Retail", "SME", "Corporate"] as const;

function extractSegments(q: string): string[] {
  return SEGMENTS.filter((s) => new RegExp(`\\b${s}\\b`, "i").test(q));
}
function extractNumber(q: string): number | undefined {
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const m = q.match(/\b(?:top|best|first|highest)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b/i);
  if (!m) return undefined;
  const v = m[1]!.toLowerCase();
  return words[v] ?? Number(v);
}
function extractYear(q: string): number | undefined {
  const m = q.match(/\b(20\d{2})\b/);
  return m ? Number(m[1]) : undefined;
}

interface Rule {
  templateId: string;
  test: (q: string) => boolean;
  params: (q: string) => Record<string, unknown>;
}

/** Ordered: the first matching rule wins. Deterministic and offline. */
const RULES: Rule[] = [
  {
    templateId: "branch_rejection_rate",
    test: (q) => /reject/i.test(q) && /branch/i.test(q),
    params: (q) => ({ limit: extractNumber(q) ?? 8 }),
  },
  {
    templateId: "approval_rate_kpi",
    test: (q) => /(approval|approved)\s*(rate|%|percent)/i.test(q) || /rate of approval/i.test(q),
    params: (q) => ({ segment: extractSegments(q)[0] ?? null }),
  },
  {
    templateId: "segment_onboarding_comparison",
    test: (q) => /(compare|vs\.?|versus|comparison)/i.test(q) && /(onboard|application)/i.test(q),
    params: (q) => {
      const s = extractSegments(q);
      return { segments: s.length ? s : ["Retail", "SME", "Corporate"] };
    },
  },
  {
    templateId: "monthly_applications_by_segment",
    test: (q) => /(month|trend|over time)/i.test(q) && /(onboard|application)/i.test(q),
    params: (q) => ({ year: extractYear(q) ?? 2026 }),
  },
  {
    templateId: "top_customers_by_transaction_value",
    test: (q) => /customer/i.test(q) && /(top|highest|largest|biggest|most)/i.test(q) && /(transaction|value|spend)/i.test(q),
    params: (q) => ({ limit: extractNumber(q) ?? 5, segment: extractSegments(q)[0] ?? null }),
  },
  {
    templateId: "monthly_transaction_value",
    test: (q) => /transaction/i.test(q) && /(month|trend|over time|volume|value)/i.test(q),
    params: (q) => ({ segment: extractSegments(q)[0] ?? null }),
  },
  {
    templateId: "customers_by_branch",
    test: (q) => /customer/i.test(q) && /branch/i.test(q),
    params: () => ({}),
  },
];

export class MockPlanner implements Planner {
  readonly name = "mock" as const;

  async plan(question: string): Promise<QueryPlan> {
    const rule = RULES.find((r) => r.test(question));
    if (!rule) {
      return { kind: "unsupported", reason: "I couldn't match that question to any of the banking datasets I can query." };
    }
    return { kind: "query", templateId: rule.templateId, params: rule.params(question) };
  }
}
