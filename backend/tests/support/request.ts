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
  // Split like CEF's local server does: query values stay URL-encoded.
  const [route, query = ""] = path.split("?");
  const response = await handler(
    {
      method,
      path: route,
      body: body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body),
      pathParameters: {},
      queryStringParameters: Object.fromEntries(query.split("&").filter(Boolean).map((pair) => pair.split("="))),
      headers: token ? { ...headers, authorization: `Bearer ${token}` } : headers,
      version: "commonEvent",
    },
    {} as Context,
  );
  const type = String(response.headers?.["Content-Type"] ?? "");
  const text = response.body ?? "null";
  return { status: response.statusCode, headers: response.headers, body: type.includes("application/json") ? JSON.parse(text) : text };
}
