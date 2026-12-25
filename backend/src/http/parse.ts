import type { z } from "zod";
import { AppError } from "../domain/errors";

/** Validates a JSON request body and reports the first problem of each field. */
export function parseBody<T>(schema: z.ZodType<T>, body: string | null | undefined): T {
  let json: unknown;
  try {
    json = JSON.parse(body || "{}");
  } catch {
    throw new AppError(400, "INVALID_JSON", "The request body is not valid JSON");
  }

  const result = schema.safeParse(json);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join(".") || "body"] ??= issue.message;
  throw new AppError(400, "VALIDATION_FAILED", "Some fields are missing or invalid", fields);
}
