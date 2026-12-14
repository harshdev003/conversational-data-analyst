import { Router, type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import type { ApiResponse } from "../contracts.js";
import { AppError } from "../errors.js";
import { EXAMPLE_QUESTIONS, type AskService } from "../query/askService.js";

const AskBody = z.object({
  question: z.string().trim().min(3, "Question is too short").max(500, "Question is too long (max 500 characters)"),
});

export function apiRouter(service: AskService): Router {
  const r = Router();

  r.get("/health", (_req, res) => res.json({ ok: true, data: { status: "up" } } satisfies ApiResponse<unknown>));

  r.get("/examples", (_req, res) =>
    res.json({ ok: true, data: { questions: EXAMPLE_QUESTIONS, catalog: service.catalog() } } satisfies ApiResponse<unknown>));

  r.post("/ask", async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = AskBody.safeParse(req.body);
      if (!body.success) throw new AppError("VALIDATION_ERROR", body.error.issues[0]?.message ?? "Invalid request", 400);
      const data = await service.ask(body.data.question);
      res.json({ ok: true, data } satisfies ApiResponse<typeof data>);
    } catch (err) {
      next(err);
    }
  });

  return r;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      ok: false,
      error: { code: err.code, message: err.message, suggestions: err.suggestions },
    } satisfies ApiResponse<never>);
    return;
  }
  if (err instanceof SyntaxError) {
    res.status(400).json({ ok: false, error: { code: "VALIDATION_ERROR", message: "Malformed JSON body" } } satisfies ApiResponse<never>);
    return;
  }
  console.error("[unhandled]", err);
  res.status(500).json({ ok: false, error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } } satisfies ApiResponse<never>);
}
