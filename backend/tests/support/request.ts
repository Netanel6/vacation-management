import type { Context } from "aws-lambda";
import { handler } from "../../src/index";

/** Calls the CEF handler the way the local server does. */
export async function request(method: string, path: string) {
  const response = await handler(
    { method, path, body: null, pathParameters: {}, queryStringParameters: {}, headers: {}, version: "commonEvent" },
    {} as Context,
  );
  return { status: response.statusCode, body: JSON.parse(response.body ?? "null") };
}
