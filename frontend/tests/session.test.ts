import { AxiosError, type AxiosAdapter } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, client, connectSession } from "../src/api/client";
import { createAppStore } from "../src/store";

const realAdapter = client.defaults.adapter;
const expired = vi.fn();
let token: string | null = null;

/** Answers every call with one response, without a network. */
function respond(status: number, data: unknown) {
  client.defaults.adapter = (async (config) => {
    const response = { data, status, statusText: "", headers: {}, config };
    if (status < 400) return response;
    throw new AxiosError("failed", undefined, config, null, response);
  }) as AxiosAdapter;
}

beforeEach(() => {
  localStorage.clear();
  expired.mockClear();
  token = null;
  connectSession({ getToken: () => token, onSessionExpired: expired });
});
afterEach(() => void (client.defaults.adapter = realAdapter));

describe("API errors", () => {
  it("turns the error envelope into an ApiError with its fields", async () => {
    respond(400, { error: { code: "INVALID_DATES", message: "Check the vacation dates", fields: { startDate: "Past" } } });
    const error = await client.get("/x").catch((reason) => reason);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: "INVALID_DATES", fields: { startDate: "Past" } });
  });

  it("explains a response that did not come from the API", async () => {
    respond(502, "Bad gateway");
    await expect(client.get("/x")).rejects.toMatchObject({ status: 502, code: "UNREACHABLE" });
  });

  it("ends the session only when a sent token is refused", async () => {
    respond(401, { error: { code: "INVALID_CREDENTIALS", message: "Wrong email or password" } });
    await expect(client.post("/auth/login")).rejects.toBeInstanceOf(ApiError);
    expect(expired).not.toHaveBeenCalled();

    token = "old";
    await expect(client.get("/x")).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalledOnce();
  });
});

describe("session", () => {
  const user = { id: "1", email: "dana@example.com", fullName: "Dana", role: "REQUESTER" };

  it("keeps the session across a reload and forgets it on sign out", async () => {
    respond(200, { token: "abc", user });
    const store = createAppStore();
    await store.dispatch("auth/login", { email: user.email, password: "x" });
    expect(createAppStore().state.auth).toMatchObject({ token: "abc", user });

    await store.dispatch("auth/logout");
    expect(createAppStore().state.auth).toMatchObject({ token: null, user: null });
  });

  it("stays signed out when the check of the stored token answers late", async () => {
    localStorage.setItem("vacation.session", JSON.stringify({ token: "abc", user }));
    let answer!: () => void;
    client.defaults.adapter = (async (config) => {
      await new Promise<void>((resolve) => (answer = resolve));
      return { data: user, status: 200, statusText: "", headers: {}, config };
    }) as AxiosAdapter;
    const store = createAppStore();
    const verifying = store.dispatch("auth/verify");
    await vi.waitFor(() => expect(answer).toBeTypeOf("function"));
    await store.dispatch("auth/logout");
    answer();
    await verifying;
    expect(store.state.auth).toMatchObject({ token: null, user: null });
  });

  it("ignores a damaged stored session", () => {
    localStorage.setItem("vacation.session", "{oops");
    expect(createAppStore().state.auth.user).toBeNull();
  });
});
