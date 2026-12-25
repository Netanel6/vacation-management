import { today, type CalendarDate } from "@internationalized/date";

/** Matches the backend's APP_TIME_ZONE: it decides which day "today" is for vacation dates. */
export const BUSINESS_TIME_ZONE = "Asia/Jerusalem";

export const businessToday = (): CalendarDate => today(BUSINESS_TIME_ZONE);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `2027-01-12` → `12 Jan 2027`. Works on the text, so no time zone can shift the day. */
export function formatDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export const formatRange = (startDate: string, endDate: string): string =>
  startDate === endDate ? formatDate(startDate) : `${formatDate(startDate)} to ${formatDate(endDate)}`;

export const formatDays = (days: number): string => (days === 1 ? "1 day" : `${days} days`);

/** Calendar days in an inclusive range. */
export const countDays = (startDate: string, endDate: string): number =>
  Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / 86_400_000) + 1;

/** A moment in time, shown in the business time zone: `12 Jan 2027, 14:05`. */
export function formatMoment(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: BUSINESS_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(iso))
      .map((part) => [part.type, part.value]),
  );
  return `${formatDate(`${parts.year}-${parts.month}-${parts.day}`)}, ${parts.hour}:${parts.minute}`;
}
