import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { z } from "zod";
import type { Actor } from "../domain/types";
import { parseQuery } from "../http/parse";
import { listVacations } from "../services/calendarService";
import { exportApproved } from "../services/exportService";

const date = z.iso.date("Use a real date in the format YYYY-MM-DD");
const range = z.object({ from: date, to: date });

export const parseRange = (event: CommonEvent) => parseQuery(range, event);

export function getRange({ from, to }: z.infer<typeof range>) {
  return listVacations(from, to);
}

export async function exportIcs(_input: unknown, _event: CommonEvent, actor: Actor) {
  // A plain result, because CEF's Response would JSON-encode the file.
  return {
    statusCode: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="vacations.ics"',
    },
    body: await exportApproved(actor),
  };
}
