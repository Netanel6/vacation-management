import type { Context } from "aws-lambda";
import { handler } from "../../src/index";

interface Options {
  body?: unknown;
  /** Sent as is when a string, so tests can send malformed JSON. */
  token?: string;
  headers?: Record<string, string>;
}

/** Calls the CEF handler the way the local server does. */
export async function request(method: string, path: string, { body, token, headers = {} }: Options = {}) {
  const response = await handler(
    {
      method,
      path,
      body: body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body),
      pathParameters: {},
      queryStringParameters: {},
      headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers,
      version: "commonEvent",
    },
    {} as Context,
  );
  return { status: response.statusCode, body: JSON.parse(response.body ?? "null") };
}
