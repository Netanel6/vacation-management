import { parseDate } from "@internationalized/date";
import type { CalendarItem } from "@/api/types";

export interface Coverage {
  /** Other people's pending and approved vacations inside the dates, earliest first. */
  others: CalendarItem[];
  /** The first day on which the most of those people are away. */
  busiest: { date: string; count: number } | null;
}

/** Who else is away between two dates, not counting the person asking. */
export function coverage(items: CalendarItem[], startDate: string, endDate: string, requesterId: string): Coverage {
  const others = items.filter(
    (item) => item.requester.id !== requesterId && item.startDate <= endDate && item.endDate >= startDate,
  );
  let busiest: Coverage["busiest"] = null;
  for (let day = parseDate(startDate); day.toString() <= endDate; day = day.add({ days: 1 })) {
    const date = day.toString();
    const away = others.filter((item) => item.startDate <= date && item.endDate >= date);
    const count = new Set(away.map((item) => item.requester.id)).size;
    if (count > (busiest?.count ?? 0)) busiest = { date, count };
  }
  return { others, busiest };
}
