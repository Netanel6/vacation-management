import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";
import { ApiError } from "../src/api/client";
import * as notificationsApi from "../src/api/notifications";
import * as api from "../src/api/requests";
import DecisionActions from "../src/components/requests/DecisionActions.vue";
import { createAppRouter } from "../src/router";
import { createAppStore, storeKey } from "../src/store";
import AllRequestsView from "../src/views/AllRequestsView.vue";

vi.mock("../src/api/requests");
vi.mock("../src/api/notifications");

const DANA = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
  vi.resetAllMocks();
  vi.mocked(api.listRequesters).mockResolvedValue([{ id: DANA, fullName: "Dana" }]);
  vi.mocked(api.listAll).mockResolvedValue({ items: [], page: 1, pageSize: 10, total: 0 });
});

function signedIn() {
  const store = createAppStore();
  store.commit("auth/signedIn", { token: "t", user: { id: "v", email: "m@example.com", fullName: "Maya", role: "VALIDATOR" } });
  return store;
}

const request = { id: "r1", version: 3, startDate: "2031-01-05", endDate: "2031-01-07", requester: { id: DANA, fullName: "Dana" } };
const button = (label: string) =>
  [...document.body.querySelectorAll("button")].find((element) => element.textContent?.trim() === label)!;

describe("all requests page", () => {
  it("sends the filters and page in the URL to the server", async () => {
    const store = signedIn();
    const router = createAppRouter(store, createMemoryHistory());
    await router.push(`/admin/requests?status=PENDING&user=${DANA}&page=2`);
    const wrapper = mount(AllRequestsView, { global: { plugins: [[store, storeKey], router] } });
    await flushPromises();
    expect(api.listAll).toHaveBeenLastCalledWith({ status: "PENDING", userId: DANA, page: 2 });
    expect(wrapper.text()).toContain("No requests match these filters");
  });
});

describe("a mistyped person in the URL", () => {
  it("is ignored instead of breaking the list", async () => {
    const router = createAppRouter(signedIn(), createMemoryHistory());
    const store = signedIn();
    await router.push("/admin/requests?user=nope");
    mount(AllRequestsView, { global: { plugins: [[store, storeKey], router] } });
    await flushPromises();
    expect(api.listAll).toHaveBeenLastCalledWith({ status: undefined, userId: undefined, page: 1 });
  });
});

describe("deciding a request", () => {
  const actions = () =>
    mount(DecisionActions, { props: { request }, attachTo: document.body, global: { plugins: [[signedIn(), storeKey]] } });

  it("approves the version on screen", async () => {
    vi.mocked(api.approveRequest).mockResolvedValue({} as never);
    const wrapper = actions();
    button("Approve").click();
    await flushPromises();
    expect(api.approveRequest).toHaveBeenCalledWith("r1", 3);
    expect(wrapper.emitted("changed")).toHaveLength(1);
  });

  it("does not reject without a comment", async () => {
    vi.mocked(api.rejectRequest).mockResolvedValue({} as never);
    actions();
    button("Reject").click();
    await flushPromises();
    button("Reject request").click();
    await flushPromises();
    expect(api.rejectRequest).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain("Explain why you are rejecting");

    const comment = document.body.querySelector("textarea")!;
    comment.value = "  Release week  ";
    comment.dispatchEvent(new Event("input"));
    await flushPromises();
    button("Reject request").click();
    await flushPromises();
    expect(api.rejectRequest).toHaveBeenCalledWith("r1", 3, "Release week");
  });

  it("asks for a reload when the request changed meanwhile", async () => {
    vi.mocked(api.approveRequest).mockRejectedValue(new ApiError(409, "STALE", "This request changed after you opened it."));
    const wrapper = actions();
    button("Approve").click();
    await flushPromises();
    expect(wrapper.emitted("changed")).toHaveLength(1);
  });
});

describe("notifications", () => {
  const answer = {
    items: [
      {
        id: "n1",
        type: "REQUEST_SUBMITTED" as const,
        readAt: null,
        createdAt: "2030-12-01T10:00:00.000Z",
        request: { ...request, status: "PENDING" as const },
      },
    ],
    unreadCount: 1,
  };

  it("are forgotten at sign-out, including an answer still on its way", async () => {
    let deliver!: (value: typeof answer) => void;
    vi.mocked(notificationsApi.listNotifications)
      .mockResolvedValueOnce(answer)
      .mockImplementationOnce(() => new Promise((resolve) => (deliver = resolve)));
    const store = signedIn();
    await store.dispatch("notifications/fetch");
    expect(store.state.notifications.unreadCount).toBe(1);
    const late = store.dispatch("notifications/fetch");
    await store.dispatch("auth/logout");
    deliver(answer);
    await late;
    expect(store.state.notifications.items).toEqual([]);
    expect(store.state.notifications.unreadCount).toBe(0);
  });
});
