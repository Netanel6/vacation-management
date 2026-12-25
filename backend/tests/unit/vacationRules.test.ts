import { describe, expect, it } from "vitest";
import { addDays, daysInclusive, todayIn } from "../../src/domain/dates";
import { assertValidDates, requireComment } from "../../src/domain/vacationRules";

const today = "2030-03-10";

describe("date rules", () => {
  it("accepts today and a one-day vacation", () => {
    expect(() => assertValidDates(today, today, today)).not.toThrow();
  });

  it("refuses a start date of yesterday", () => {
    expect(() => assertValidDates("2030-03-09", "2030-03-12", today)).toThrow(expect.objectContaining({ code: "INVALID_DATES" }));
  });

  it("refuses an end date before the start date", () => {
    expect(() => assertValidDates("2030-03-12", "2030-03-11", today)).toThrow(expect.objectContaining({ code: "INVALID_DATES" }));
  });

  it("limits how long and how far ahead a vacation can be", () => {
    expect(() => assertValidDates(today, "2031-03-10", today)).not.toThrow(); // 366 days
    expect(() => assertValidDates(today, "2031-03-11", today)).toThrow(expect.objectContaining({ code: "INVALID_DATES" }));
    expect(() => assertValidDates("2032-03-09", "2032-03-09", today)).not.toThrow(); // 730 days ahead
    expect(() => assertValidDates("2032-03-10", "2032-03-10", today)).toThrow(expect.objectContaining({ code: "INVALID_DATES" }));
  });

  it("takes today from the business time zone, not the server", () => {
    const lateEveningUtc = new Date("2030-03-09T23:30:00Z");
    expect(todayIn("Asia/Jerusalem", lateEveningUtc)).toBe("2030-03-10");
    expect(todayIn("UTC", lateEveningUtc)).toBe("2030-03-09");
  });

  it("counts and adds calendar days across months and daylight saving", () => {
    expect(daysInclusive("2030-03-28", "2030-04-02")).toBe(6);
    expect(daysInclusive(today, today)).toBe(1);
    expect(addDays("2030-12-31", 1)).toBe("2031-01-01");
  });

  it.each([undefined, null, "", "   "])("treats %j as a missing rejection comment", (comment) => {
    expect(() => requireComment(comment)).toThrow(expect.objectContaining({ code: "COMMENT_REQUIRED" }));
  });
});
