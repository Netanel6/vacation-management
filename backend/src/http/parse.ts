import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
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

  return validate(schema, json);
}

/** Validates the query string. An empty value counts as absent. */
export function parseQuery<T>(schema: z.ZodType<T>, event: CommonEvent): T {
  // CEF's local server passes values as they appear in the URL; API Gateway has already decoded them.
  const decode = event.version === "commonEvent" ? (value: string) => decodeURIComponent(value.replace(/\+/g, " ")) : String;
  const query = Object.fromEntries(
    Object.entries(event.queryStringParameters ?? {}).flatMap(([name, value]) => (value ? [[name, decode(value)]] : [])),
  );
  return validate(schema, query);
}

function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join(".") || "body"] ??= issue.message;
  throw new AppError(400, "VALIDATION_FAILED", "Some fields are missing or invalid", fields);
}
