import type { AnswerPayload, ApiResponse } from "./types";

export async function ask(question: string): Promise<ApiResponse<AnswerPayload>> {
  try {
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    return (await res.json()) as ApiResponse<AnswerPayload>;
  } catch {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Can't reach the server. Is the API running on port 4000?" } };
  }
}

export async function fetchExamples(): Promise<string[]> {
  try {
    const res = await fetch("/api/examples");
    const body = (await res.json()) as ApiResponse<{ questions: string[] }>;
    return body.ok ? body.data.questions : [];
  } catch {
    return [];
  }
}
