import { describe, expect, it } from "vitest";
import { toIcs } from "../../src/domain/ics";

const event = { uid: "1@test", summary: "Dana", startDate: "2031-12-31", endDate: "2031-12-31", stamp: new Date("2031-01-02T03:04:05.678Z") };

describe("iCalendar output", () => {
  it("writes an all-day event whose end is the day after the last day, with CRLF lines", () => {
    const ics = toIcs([event]);
    expect(ics).toContain("\r\nDTSTAMP:20310102T030405Z\r\nDTSTART;VALUE=DATE:20311231\r\nDTEND;VALUE=DATE:20320101\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("escapes text", () => {
    expect(toIcs([{ ...event, summary: "a\\b; c, d\ne" }])).toContain("SUMMARY:a\\\\b\\; c\\, d\\ne\r\n");
  });

  it("folds long lines at 75 octets without splitting a character", () => {
    const summary = "חופשה ".repeat(30) + "🌴".repeat(20);
    const ics = toIcs([{ ...event, summary }]);
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(ics.replace(/\r\n /g, "")).toContain(`SUMMARY:${summary}\r\n`);
  });
});
