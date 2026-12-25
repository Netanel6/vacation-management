import { describe, expect, it } from "vitest";
import { createMemoryHistory } from "vue-router";
import type { Role, User } from "../src/api/types";
import { createAppRouter } from "../src/router";
import { afterLogin } from "../src/router/guard";
import { createAppStore } from "../src/store";

const user = (role: Role): User => ({ id: "1", email: "a@example.com", fullName: "A", role });

/** A router whose store holds a session the server has already confirmed. */
function app(role?: Role) {
  const store = createAppStore();
  if (role) store.commit("auth/signedIn", { token: "t", user: user(role) });
  else store.commit("auth/signedOut");
  return createAppRouter(store, createMemoryHistory());
}

const visit = async (path: string, role?: Role) => {
  const router = app(role);
  await router.push(path);
  return router.currentRoute.value;
};

describe("protected routes", () => {
  it.each(["/", "/requests", "/admin/requests", "/calendar", "/nowhere"])("sends an anonymous visitor of %s to sign in", async (path) => {
    expect((await visit(path)).name).toBe("login");
  });

  it("remembers where the visitor was going", async () => {
    expect((await visit("/calendar")).query).toEqual({ redirect: "/calendar" });
  });

  it.each([
    ["REQUESTER", "/", "/requests"],
    ["VALIDATOR", "/", "/admin/requests"],
    ["REQUESTER", "/admin/requests", "/requests"],
    ["VALIDATOR", "/requests", "/admin/requests"],
    ["REQUESTER", "/login", "/requests"],
    ["VALIDATOR", "/calendar", "/calendar"],
    ["REQUESTER", "/calendar", "/calendar"],
  ] as const)("takes a %s from %s to %s", async (role, from, to) => {
    expect((await visit(from, role)).path).toBe(to);
  });
});

describe("redirect after signing in", () => {
  it.each([
    ["/calendar", "/calendar"],
    ["/admin/requests", "/requests"],
    ["//evil.example", "/requests"],
    ["https://evil.example", "/requests"],
    ["/nowhere", "/requests"],
    [undefined, "/requests"],
  ])("maps %s to %s for a requester", (redirect, expected) => {
    expect(afterLogin(app(), redirect, user("REQUESTER"))).toBe(expected);
  });
});
