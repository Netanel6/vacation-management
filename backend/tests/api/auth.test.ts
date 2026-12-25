import { hash } from "bcryptjs";
import { sign } from "jsonwebtoken";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDataSource, getDataSource } from "../../src/db/dataSource";
import { User } from "../../src/db/entities/User";
import { createUser, resetData } from "../support/database";
import { request } from "../support/request";

const password = "correct horse";

describe("authentication", () => {
  let user: User;

  beforeAll(async () => {
    const dataSource = await getDataSource();
    await resetData(dataSource);
    user = await createUser(dataSource, "dana", "REQUESTER", await hash(password, 4));
  });
  afterAll(closeDataSource);

  const login = (body: unknown) => request("POST", "/auth/login", { body });
  const me = (token?: string) => request("GET", "/auth/me", { token });
  const publicUser = () => ({ id: user.id, email: "dana@example.com", fullName: "dana", role: "REQUESTER" });

  it("signs in and returns a token that identifies the user, without the password hash", async () => {
    const { status, body } = await login({ email: " Dana@Example.com ", password });
    expect(status).toBe(200);
    expect(body.user).toEqual(publicUser());
    expect(await me(body.token)).toMatchObject({ status: 200, body: publicUser() });
  });

  it("answers a wrong password and an unknown email identically", async () => {
    const wrongPassword = await login({ email: "dana@example.com", password: "nope" });
    const unknownEmail = await login({ email: "nobody@example.com", password });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword).toEqual(unknownEmail);
  });

  it("refuses a NUL character instead of failing in the database", async () => {
    expect((await login({ email: "dana\u0000@example.com", password })).status).toBe(400);
  });

  it("names the missing fields", async () => {
    const { status, body } = await login({});
    expect(status).toBe(400);
    expect(Object.keys(body.error.fields)).toEqual(["email", "password"]);
  });

  it("rejects a body that is not JSON", async () => {
    expect(await login("{oops")).toMatchObject({ status: 400, body: { error: { code: "INVALID_JSON" } } });
  });

  it.each([
    ["no token", () => undefined],
    ["garbage", () => "not-a-token"],
    ["another secret", () => sign({}, "x".repeat(40), { subject: user.id })],
    ["an expired token", () => sign({ exp: 1 }, process.env.JWT_SECRET!, { subject: user.id })],
    ["an unsigned token", () => sign({}, null, { algorithm: "none", subject: user.id })],
    ["a deleted user", () => sign({}, process.env.JWT_SECRET!, { subject: "00000000-0000-0000-0000-000000000000" })],
  ])("refuses %s", async (_name, token) => {
    expect(await me(token())).toMatchObject({ status: 401, body: { error: { code: "UNAUTHENTICATED" } } });
  });

  it("does not accept a token without the Bearer scheme", async () => {
    const { body } = await login({ email: "dana@example.com", password });
    expect((await request("GET", "/auth/me", { headers: { authorization: body.token } })).status).toBe(401);
  });
});
