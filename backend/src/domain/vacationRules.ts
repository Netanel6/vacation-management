import { AppError, forbidden } from "./errors";
import type { Actor, RequestStatus, Role } from "./types";

/** Dates are `YYYY-MM-DD`, so comparing the strings compares the days. */
export function assertValidDates(startDate: string, endDate: string, today: string): void {
  const fields: Record<string, string> = {};
  if (startDate < today) fields.startDate = "The start date cannot be in the past";
  if (endDate < startDate) fields.endDate = "The end date cannot be before the start date";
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
