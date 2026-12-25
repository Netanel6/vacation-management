import "reflect-metadata";
import path from "node:path";
import {
  APIGatewayProxyStructuredResultV2,
  Context,
  LambdaEvent,
  Response,
  buildCommonEvent,
  getRouteConfig,
  loadEnv,
  resolveHandlerRef,
  setLambdaContext,
  startDevServer,
} from "commoneventframework";
import { AppError } from "./domain/errors";
import type { Actor } from "./domain/types";
import "./generated/HandlerRegistry";
import { authenticateRequest } from "./http/authenticate";
import { errorResponse } from "./http/errorResponse";

const envReady = loadEnv();

// CEF looks for root.yaml next to the process entry script, which is wrong under a test runner.
// Building one event with an explicit path loads the routes once, from beside this file.
buildCommonEvent(
  { path: "/health", method: "GET", body: null, pathParameters: undefined, queryStringParameters: {}, headers: {}, version: "commonEvent" },
  path.join(__dirname, "root.yaml"),
);

type Handler = (input: unknown, event: unknown, actor?: Actor) => Promise<object>;

// Every other route requires a signed-in user, so a route added later is protected by default.
const PUBLIC_HANDLERS = new Set(["handlers/health#getHealth", "handlers/auth#login"]);

export async function handler(event: LambdaEvent, context: Context): Promise<APIGatewayProxyStructuredResultV2> {
  try {
    await envReady;
    await setLambdaContext(context);
    const commonEvent = buildCommonEvent(event);
    const route = getRouteConfig(commonEvent);

    // CEF adds unauthenticated diagnostic routes (/context, /dependencies, /parameter-store/*). Keep them closed.
    const isBuiltin = route?.handler?.startsWith("__builtin__/");
    const isDocs = route?.handler?.startsWith("__builtin__/doc") && process.env.NODE_ENV !== "production";
    if (!route?.handler || (isBuiltin && !isDocs)) {
      return errorResponse(404, "NOT_FOUND", "Route not found");
    }

    const actor = isDocs || PUBLIC_HANDLERS.has(route.handler) ? undefined : await authenticateRequest(commonEvent.headers);

    const run = resolveHandlerRef(route.handler) as Handler | undefined;
    if (!run) throw new Error(`Handler "${route.handler}" is not registered`);
    const parse = route.inputParser ? (resolveHandlerRef(route.inputParser) as ((e: unknown) => unknown) | undefined) : undefined;
    if (route.inputParser && !parse) throw new Error(`Input parser "${route.inputParser}" is not registered`);

    const result = await run(parse ? parse(commonEvent) : {}, commonEvent, actor);
    return "statusCode" in result ? (result as APIGatewayProxyStructuredResultV2) : new Response(200, result);
  } catch (error) {
    if (error instanceof AppError) return errorResponse(error.status, error.code, error.message, error.fields);
    if (error instanceof URIError) return errorResponse(400, "BAD_REQUEST", "Malformed request path");
    console.error("unhandled request error", error);
    return errorResponse(500, "INTERNAL_ERROR", "Something went wrong");
  }
}

if (process.argv.includes("--local")) {
  // CEF's local server can throw outside our handler (for example on a bad /invoke body).
  // Without this, one bad request stops the process.
  process.on("unhandledRejection", (reason) => console.error("unhandled rejection", reason));
  process.on("uncaughtException", (error) => console.error("uncaught exception", error));
  startDevServer(handler);
}
