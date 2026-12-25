import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";
import * as api from "../src/api/auth";
import { ApiError } from "../src/api/client";
import { createAppRouter } from "../src/router";
import { createAppStore, storeKey } from "../src/store";
import LoginView from "../src/views/LoginView.vue";

vi.mock("../src/api/auth");

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});

async function open(path = "/login", store = createAppStore()) {
  const router = createAppRouter(store, createMemoryHistory());
  await router.push(path);
  const wrapper = mount(LoginView, { global: { plugins: [[store, storeKey], router] } });
  const signIn = async (email: string, password: string) => {
    await wrapper.get("#email").setValue(email);
    await wrapper.get("#password").setValue(password);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
  };
  return { wrapper, router, signIn };
}

describe("login page", () => {
  it("asks for both fields before calling the server", async () => {
    const { wrapper, signIn } = await open();
    await signIn("", "");
    expect(wrapper.text()).toContain("Enter your email");
    expect(wrapper.text()).toContain("Enter your password");
    expect(api.login).not.toHaveBeenCalled();
  });

  it("says why a signed-in user landed here again", async () => {
    const store = createAppStore();
    store.commit("auth/signedOut", "expired");
    const { wrapper } = await open("/login", store);
    expect(wrapper.get('[role="alert"]').text()).toBe("Your session ended. Sign in again to continue.");
  });

  it("shows the server's message and keeps what was typed", async () => {
    vi.mocked(api.login).mockRejectedValue(new ApiError(401, "INVALID_CREDENTIALS", "Wrong email or password"));
    const { wrapper, signIn } = await open();
    await signIn("dana@example.com", "nope");
    expect(wrapper.get('[role="alert"]').text()).toBe("Wrong email or password");
    expect((wrapper.get("#email").element as HTMLInputElement).value).toBe("dana@example.com");
  });

  it("returns a signed-in user to the page they asked for", async () => {
    const user = { id: "1", email: "dana@example.com", fullName: "Dana", role: "REQUESTER" as const };
    vi.mocked(api.login).mockResolvedValue({ token: "t", user });
    const { router, signIn } = await open("/login?redirect=/calendar");
    await signIn(user.email, "secret");
    // The target page is loaded on demand, which takes longer than a flush.
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe("/calendar"));
  });
});
