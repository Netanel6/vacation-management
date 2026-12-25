import { describe, expect, it } from "vitest";
import { countDays, formatDate, formatDays, formatMoment, formatRange } from "../src/lib/dates";

describe("date formatting", () => {
  it("writes every date the same way", () => {
    expect(formatDate("2027-01-05")).toBe("5 Jan 2027");
    expect(formatDate("2027-09-30")).toBe("30 Sep 2027");
    expect(formatRange("2027-01-05", "2027-01-05")).toBe("5 Jan 2027");
    expect(formatRange("2026-12-30", "2027-01-02")).toBe("30 Dec 2026 to 2 Jan 2027");
  });

  it("counts calendar days inclusively, across a clock change", () => {
    expect(countDays("2027-03-25", "2027-03-28")).toBe(4);
    expect(formatDays(1)).toBe("1 day");
    expect(formatDays(4)).toBe("4 days");
  });

  it("shows a moment in the business time zone", () => {
    expect(formatMoment("2027-01-05T23:30:00.000Z")).toBe("6 Jan 2027, 01:30");
  });
});
