import type { RequestEvent } from "../db/entities/RequestEvent";
import type { User } from "../db/entities/User";
import type { VacationRequest } from "../db/entities/VacationRequest";
import { daysInclusive } from "../domain/dates";

const person = (user: User) => ({ id: user.id, fullName: user.fullName });

/** The API shape of a request. Requires the `requester` and `decidedBy` relations. */
export function toRequestDto(request: VacationRequest) {
  return {
    id: request.id,
    requester: person(request.requester!),
    startDate: request.startDate,
    endDate: request.endDate,
    days: daysInclusive(request.startDate, request.endDate),
    reason: request.reason,
    status: request.status,
    decisionComment: request.decisionComment,
    decidedBy: request.decidedBy ? person(request.decidedBy) : null,
    decidedAt: request.decidedAt,
    version: request.version,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
  };
}

export function toEventDto(event: RequestEvent) {
  return { id: event.id, type: event.type, actor: person(event.actor!), changes: event.changes, createdAt: event.createdAt };
}
