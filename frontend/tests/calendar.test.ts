import { parseDate } from "@internationalized/date";
import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory } from "vue-router";
import * as api from "../src/api/requests";
import type { CalendarItem, Role } from "../src/api/types";
import CalendarEventDialog from "../src/components/calendar/CalendarEventDialog.vue";
import CalendarGrid from "../src/components/calendar/CalendarGrid.vue";
import { freeRange, layoutWeek, weekOf, weeksOfMonth } from "../src/lib/calendarLayout";
import { createAppRouter } from "../src/router";
import { createAppStore, storeKey } from "../src/store";
import CalendarView from "../src/views/CalendarView.vue";

vi.mock("../src/api/requests");

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = "";
  vi.resetAllMocks();
  vi.mocked(api.listVacations).mockResolvedValue([]);
});

const vacation = (who: string, startDate: string, endDate: string, status: CalendarItem["status"] = "PENDING"): CalendarItem => ({
  id: `${who}-${startDate}`,
  requester: { id: who, fullName: who },
  startDate,
  endDate,
  days: 1,
  status,
  version: 1,
});

describe("calendar layout", () => {
  it("covers a month with whole weeks that start on Sunday", () => {
    const weeks = weeksOfMonth(parseDate("2027-01-15"));
    expect(weeks).toHaveLength(6);
    expect([weeks[0][0], weeks[5][6]]).toEqual(["2026-12-27", "2027-02-06"]);
    // A month that fills exactly four weeks gets no empty fifth one.
    expect(weeksOfMonth(parseDate("2026-02-01"))).toHaveLength(4);
  });

  it("cuts vacations at the edges of the week and never stacks two on a day", () => {
    const week = weekOf(parseDate("2027-01-05"));
    const segments = layoutWeek(
      [vacation("a", "2027-01-01", "2027-01-04"), vacation("b", "2027-01-04", "2027-01-12"), vacation("c", "2027-01-06", "2027-01-06")],
      week,
    );
    expect(segments.map(({ item, start, span, lane, startsBefore, endsAfter }) => [item.requester.id, start, span, lane, startsBefore, endsAfter])).toEqual([
      ["a", 0, 2, 0, true, false],
      ["b", 1, 6, 1, false, true],
      ["c", 3, 1, 0, false, false],
    ]);
  });

  it("refuses a range that crosses a taken day, in either direction", () => {
    const isFree = (date: string) => date !== "2027-01-06";
    expect(freeRange("2027-01-05", "2027-01-04", isFree)).toEqual(["2027-01-04", "2027-01-05"]);
    expect(freeRange("2027-01-05", "2027-01-07", isFree)).toBeNull();
  });
});

describe("choosing days on the calendar", () => {
  const grid = () =>
    mount(CalendarGrid, {
      attachTo: document.body,
      props: { weeks: [weekOf(parseDate("2027-01-05"))], items: [], today: "2027-01-04", isFree: (date: string) => date >= "2027-01-04" },
    });
  const day = (wrapper: ReturnType<typeof grid>, date: string) => wrapper.get(`[data-date="${date}"]`);

  it("asks for one day on click and ignores a past day", async () => {
    const wrapper = grid();
    await day(wrapper, "2027-01-03").trigger("click");
    await day(wrapper, "2027-01-05").trigger("click");
    expect(wrapper.emitted("select")).toEqual([["2027-01-05", "2027-01-05"]]);
  });

  it("stretches a range with Shift and the arrows", async () => {
    const wrapper = grid();
    await day(wrapper, "2027-01-05").trigger("keydown", { key: "ArrowRight", shiftKey: true });
    await day(wrapper, "2027-01-06").trigger("keydown", { key: "ArrowRight", shiftKey: true });
    await day(wrapper, "2027-01-07").trigger("keydown", { key: "Enter" });
    expect(wrapper.emitted("select")).toEqual([["2027-01-05", "2027-01-07"]]);
  });

  it("selects a range dragged with the mouse", async () => {
    const wrapper = grid();
    await day(wrapper, "2027-01-05").trigger("pointerdown", { pointerType: "mouse", button: 0 });
    await day(wrapper, "2027-01-07").trigger("pointerenter");
    window.dispatchEvent(new Event("pointerup"));
    expect(wrapper.emitted("select")).toEqual([["2027-01-05", "2027-01-07"]]);
  });
});

describe("deciding from the calendar", () => {
  async function dialog(role: Role) {
    const store = createAppStore();
    store.commit("auth/signedIn", { token: "t", user: { id: "me", email: "e@example.com", fullName: "Me", role } });
    const router = createAppRouter(store, createMemoryHistory());
    await router.push("/calendar");
    mount(CalendarEventDialog, {
      attachTo: document.body,
      props: { item: vacation("Dana", "2027-01-05", "2027-01-07") },
      global: { plugins: [[store, storeKey], router] },
    });
    await flushPromises();
    return [...document.body.querySelectorAll("button")].map((button) => button.textContent?.trim());
  }

  it("offers approve and reject to a validator only", async () => {
    expect(await dialog("REQUESTER")).not.toContain("Approve");
    document.body.innerHTML = "";
    expect(await dialog("VALIDATOR")).toEqual(expect.arrayContaining(["Approve", "Reject"]));
  });
});

describe("calendar page", () => {
  it("survives signing out while it is still on screen", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: () => {}, removeEventListener: () => {} }));
    const errors: unknown[] = [];
    const store = createAppStore();
    store.commit("auth/signedIn", { token: "t", user: { id: "me", email: "e@example.com", fullName: "Me", role: "REQUESTER" } });
    const router = createAppRouter(store, createMemoryHistory());
    await router.push("/calendar");
    mount(CalendarView, { global: { plugins: [[store, storeKey], router], config: { errorHandler: (error) => errors.push(error) } } });
    await flushPromises();
    await store.dispatch("auth/logout");
    await flushPromises();
    expect(errors).toEqual([]);
    vi.unstubAllGlobals();
  });
});

describe("a crowded day", () => {
  it("shows three vacations and sums up the rest", async () => {
    const items = ["a", "b", "c", "d", "e"].map((who) => vacation(who, "2027-01-05", "2027-01-05", "APPROVED"));
    const wrapper = mount(CalendarGrid, {
      props: { weeks: [weekOf(parseDate("2027-01-05"))], items, today: "2027-01-04", maxLanes: 3 },
    });
    const more = wrapper.findAll("button").find((button) => button.text() === "+2 more")!;
    await more.trigger("click");
    expect(wrapper.emitted("day")).toEqual([["2027-01-05"]]);
  });
});
