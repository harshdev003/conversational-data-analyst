import type { ErrorCode } from "./contracts.js";

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly status = 400,
    public readonly suggestions?: string[],
  ) {
    super(message);
    this.name = "AppError";
  }
}
