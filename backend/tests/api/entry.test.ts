import { describe, expect, it } from "vitest";
import { request } from "../support/request";

describe("CEF entry", () => {
  it("answers health through CEF with a database query", async () => {
    expect(await request("GET", "/health")).toMatchObject({ status: 200, body: { status: "ok" } });
  });

  it("returns 404 for an unknown route", async () => {
    expect((await request("GET", "/nope")).status).toBe(404);
  });

  it.each([
    ["GET", "/context"],
    ["GET", "/dependencies"],
    ["GET", "/info"],
    ["POST", "/parameter-store/flush"],
    ["POST", "/parameter-store/reload"],
  ])("keeps the built-in route %s %s closed", async (method, path) => {
    expect((await request(method, path)).status).toBe(404);
  });

  it("answers a malformed path with an error instead of rejecting", async () => {
    const { status } = await request("GET", "/health/%E0%A4%A");
    expect([400, 404]).toContain(status);
  });
});
