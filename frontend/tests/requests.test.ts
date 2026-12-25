import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";
import { ApiError } from "../src/api/client";
import * as api from "../src/api/requests";
import type { Page, VacationRequest } from "../src/api/types";
import { createAppRouter } from "../src/router";
import { createAppStore, storeKey } from "../src/store";
import MyRequestsView from "../src/views/MyRequestsView.vue";

vi.mock("../src/api/requests");

const request = (id: string, over: Partial<VacationRequest> = {}): VacationRequest => ({
  id,
  requester: { id: "1", fullName: "Dana" },
  startDate: "2031-01-05",
  endDate: "2031-01-07",
  days: 3,
  reason: null,
  status: "PENDING",
  decisionComment: null,
  decidedBy: null,
  decidedAt: null,
  version: 1,
  createdAt: "2030-12-01T10:00:00.000Z",
  updatedAt: "2030-12-01T10:00:00.000Z",
  ...over,
});
const page = (...items: VacationRequest[]): Page<VacationRequest> => ({ items, page: 1, pageSize: 10, total: items.length });

beforeEach(() => {
  localStorage.clear();
  vi.resetAllMocks();
});

function signedIn() {
  const store = createAppStore();
  store.commit("auth/signedIn", { token: "t", user: { id: "1", email: "d@example.com", fullName: "Dana", role: "REQUESTER" } });
  return store;
}

async function open(path = "/requests") {
  const store = signedIn();
  const router = createAppRouter(store, createMemoryHistory());
  await router.push(path);
  const wrapper = mount(MyRequestsView, { global: { plugins: [[store, storeKey], router] } });
  await flushPromises();
  return { wrapper, router, store };
}

describe("requests store", () => {
  it("ignores an answer that arrives after a newer question", async () => {
    let answerFirst!: (value: Page<VacationRequest>) => void;
    vi.mocked(api.listMine)
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce(page(request("new")));
    const store = signedIn();
    const first = store.dispatch("requests/fetchMine", { page: 1 });
    await store.dispatch("requests/fetchMine", { page: 2 });
    answerFirst(page(request("old")));
    await first;
    expect(store.state.requests.items.map((item) => item.id)).toEqual(["new"]);
  });

  it("forgets one person's requests when they sign out", async () => {
    vi.mocked(api.listMine).mockResolvedValue(page(request("a")));
    const store = signedIn();
    await store.dispatch("requests/fetchMine", { page: 1 });
    await store.dispatch("auth/logout");
    expect(store.state.requests.items).toEqual([]);
  });
});

describe("my requests page", () => {
  it("says an out-of-range page is empty, even with a status filter", async () => {
    vi.mocked(api.listMine).mockResolvedValue({ items: [], page: 7, pageSize: 10, total: 1 });
    const { wrapper } = await open("/requests?status=REJECTED&page=7");
    expect(wrapper.text()).toContain("This page is empty");
    expect(wrapper.text()).not.toContain("No rejected requests");
  });

  it("refetches the list after a notification is followed", async () => {
    vi.mocked(api.listMine).mockResolvedValue(page(request("a")));
    const { store } = await open();
    store.commit("notifications/followed");
    await flushPromises();
    expect(api.listMine).toHaveBeenCalledTimes(2);
  });

  it("lists requests with their dates and status", async () => {
    vi.mocked(api.listMine).mockResolvedValue(page(request("a", { reason: "Trip" })));
    const { wrapper } = await open();
    expect(wrapper.text()).toContain("5 Jan 2031 to 7 Jan 2031");
    expect(wrapper.text()).toContain("3 days, Trip");
    expect(wrapper.text()).toContain("Pending");
  });

  it("asks the server for the filter and page in the URL, ignoring nonsense", async () => {
    vi.mocked(api.listMine).mockResolvedValue(page());
    await open("/requests?status=APPROVED&page=2");
    expect(api.listMine).toHaveBeenLastCalledWith({ status: "APPROVED", page: 2 });
    await open("/requests?status=DONE&page=-4");
    expect(api.listMine).toHaveBeenLastCalledWith({ status: undefined, page: 1 });
  });

  it("invites a first request when there are none", async () => {
    vi.mocked(api.listMine).mockResolvedValue(page());
    const { wrapper } = await open();
    expect(wrapper.text()).toContain("No requests yet");
  });

  it("offers a retry when the list does not load", async () => {
    vi.mocked(api.listMine)
      .mockRejectedValueOnce(new ApiError(0, "UNREACHABLE", "The server cannot be reached."))
      .mockResolvedValue(page(request("a")));
    const { wrapper } = await open();
    expect(wrapper.get('[role="alert"]').text()).toContain("The server cannot be reached.");
    await wrapper.get('[role="alert"] button').trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("5 Jan 2031");
  });
});
