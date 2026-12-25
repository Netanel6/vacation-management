import { getDayOfWeek, parseDate, type CalendarDate } from "@internationalized/date";
import type { CalendarItem } from "@/api/types";

/** The seven dates of the week that holds `date`, Sunday first. */
export function weekOf(date: CalendarDate): string[] {
  const sunday = date.subtract({ days: getDayOfWeek(date, "en-US") });
  return Array.from({ length: 7 }, (_, index) => sunday.add({ days: index }).toString());
}

/** Whole weeks covering the month of `date`, including the neighbouring months' days at both ends. */
export function weeksOfMonth(date: CalendarDate): string[][] {
  const first = date.set({ day: 1 });
  const nextMonth = first.add({ months: 1 }).toString();
  const weeks: string[][] = [];
  for (let day = first; weekOf(day)[0] < nextMonth; day = day.add({ weeks: 1 })) weeks.push(weekOf(day));
  return weeks;
}

export const onDay = (items: CalendarItem[], date: string): CalendarItem[] =>
  items.filter((item) => item.startDate <= date && item.endDate >= date);

export interface Segment {
  item: CalendarItem;
  /** Column of the first day inside this week, 0 to 6. */
  start: number;
  span: number;
  /** Row under the day numbers; no two segments of a lane share a day. */
  lane: number;
  startsBefore: boolean;
  endsAfter: boolean;
}

/** The part of each vacation that falls in the week, stacked so that bars never cover each other. */
export function layoutWeek(items: CalendarItem[], week: string[]): Segment[] {
  const [first, last] = [week[0], week[week.length - 1]];
  const freeFrom: number[] = [];
  return items
    .filter((item) => item.startDate <= last && item.endDate >= first)
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || b.endDate.localeCompare(a.endDate) || a.id.localeCompare(b.id))
    .map((item) => {
      const startsBefore = item.startDate < first;
      const endsAfter = item.endDate > last;
      const start = startsBefore ? 0 : week.indexOf(item.startDate);
      const end = endsAfter ? week.length - 1 : week.indexOf(item.endDate);
      let lane = freeFrom.findIndex((column) => column <= start);
      if (lane === -1) lane = freeFrom.length;
      freeFrom[lane] = end + 1;
      return { item, start, span: end - start + 1, lane, startsBefore, endsAfter };
    });
}

/** The range between two days in either order, or null when any day in it cannot be requested. */
export function freeRange(from: string, to: string, isFree: (date: string) => boolean): [string, string] | null {
  const [start, end] = from <= to ? [from, to] : [to, from];
  for (let day = parseDate(start); day.toString() <= end; day = day.add({ days: 1 })) {
    if (!isFree(day.toString())) return null;
  }
  return [start, end];
}
