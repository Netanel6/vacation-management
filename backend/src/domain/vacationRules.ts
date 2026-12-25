import { addDays, daysInclusive } from "./dates";
import { AppError, forbidden } from "./errors";
import type { Actor, RequestStatus, Role } from "./types";

/** Longest single vacation, the same span one calendar query can cover. */
export const MAX_VACATION_DAYS = 366;
/** How far ahead a vacation may start: two years. */
export const MAX_DAYS_AHEAD = 730;

/** Dates are `YYYY-MM-DD`, so comparing the strings compares the days. */
export function assertValidDates(startDate: string, endDate: string, today: string): void {
  const fields: Record<string, string> = {};
  if (startDate < today) fields.startDate = "The start date cannot be in the past";
  else if (startDate > addDays(today, MAX_DAYS_AHEAD)) fields.startDate = "The start date can be at most two years ahead";
  if (endDate < startDate) fields.endDate = "The end date cannot be before the start date";
  else if (daysInclusive(startDate, endDate) > MAX_VACATION_DAYS) {
    fields.endDate = `A vacation can be at most ${MAX_VACATION_DAYS} days long`;
  }
  if (Object.keys(fields).length) throw new AppError(400, "INVALID_DATES", "Check the vacation dates", fields);
}

export function requireRole(actor: Actor, role: Role): void {
  if (actor.role !== role) throw forbidden();
}

export function requireOwner(actor: Actor, requesterId: string): void {
  if (actor.id !== requesterId) throw forbidden();
}

export function requirePending(status: RequestStatus): void {
  if (status !== "PENDING") {
    throw new AppError(409, "NOT_PENDING", `This request is already ${status.toLowerCase()} and cannot be changed`);
  }
}

/** Returns the trimmed comment. */
export function requireComment(comment: string | null | undefined): string {
  const text = comment?.trim();
  if (!text) {
    throw new AppError(400, "COMMENT_REQUIRED", "A rejection needs a comment", { comment: "Explain why you are rejecting" });
  }
  return text;
}
