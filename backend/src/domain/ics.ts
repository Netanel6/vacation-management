import { addDays } from "./dates";

/** An all-day event. `endDate` is the last day of the event, inclusive. */
export interface IcsEvent {
  uid: string;
  summary: string;
  startDate: string;
  endDate: string;
  stamp: Date;
}

const escapeText = (text: string) => text.replace(/\\/g, "\\\\").replace(/([;,])/g, "\\$1").replace(/\r\n|\r|\n/g, "\\n");

/** RFC 5545 limits a line to 75 octets; a continuation starts with a space. Characters are never split. */
function fold(line: string): string {
  let folded = "";
  let octets = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (octets + size > 75) {
      folded += "\r\n ";
      octets = 1;
    }
    folded += char;
    octets += size;
  }
  return folded;
}

const compact = (date: string) => date.replace(/-/g, "");

export function toIcs(events: IcsEvent[]): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Vacation Management//EN",
    "CALSCALE:GREGORIAN",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${event.uid}`,
      `DTSTAMP:${event.stamp.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
      `DTSTART;VALUE=DATE:${compact(event.startDate)}`,
      // DTEND is exclusive: the day after the last day off.
      `DTEND;VALUE=DATE:${compact(addDays(event.endDate, 1))}`,
      `SUMMARY:${escapeText(event.summary)}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}
