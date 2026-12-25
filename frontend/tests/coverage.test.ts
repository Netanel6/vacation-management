import { describe, expect, it } from "vitest";
import type { CalendarItem } from "../src/api/types";
import { coverage } from "../src/lib/coverage";

const away = (who: string, startDate: string, endDate: string): CalendarItem => ({
  id: `${who}-${startDate}`,
  requester: { id: who, fullName: who },
  startDate,
  endDate,
  days: 1,
  status: "APPROVED",
  version: 1,
});

describe("team coverage", () => {
  it("leaves out the person asking and vacations outside the dates", () => {
    const result = coverage(
      [away("me", "2031-01-05", "2031-01-07"), away("omer", "2031-01-01", "2031-01-04"), away("noa", "2031-01-07", "2031-01-09")],
      "2031-01-05",
      "2031-01-07",
      "me",
    );
    expect(result.others.map((item) => item.requester.id)).toEqual(["noa"]);
    expect(result.busiest).toEqual({ date: "2031-01-07", count: 1 });
  });

  it("finds the first day with the most people away, across a month boundary", () => {
    const result = coverage([away("omer", "2031-01-30", "2031-02-02"), away("noa", "2031-02-01", "2031-02-01")], "2031-01-30", "2031-02-02", "me");
    expect(result.busiest).toEqual({ date: "2031-02-01", count: 2 });
  });

  it("has no busiest day when nobody else is away", () => {
    expect(coverage([], "2031-01-05", "2031-01-05", "me")).toEqual({ others: [], busiest: null });
  });
});
