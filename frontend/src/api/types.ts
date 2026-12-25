export type Role = "REQUESTER" | "VALIDATOR";

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface Session {
  token: string;
  user: User;
}

export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";

interface Person {
  id: string;
  fullName: string;
}

export interface VacationRequest {
  id: string;
  requester: Person;
  startDate: string;
  endDate: string;
  days: number;
  reason: string | null;
  status: RequestStatus;
  decisionComment: string | null;
  decidedBy: Person | null;
  decidedAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface RequestEvent {
  id: string;
  type: "SUBMITTED" | "EDITED" | "APPROVED" | "REJECTED" | "CANCELLED";
  actor: Person;
  changes: Partial<Record<"startDate" | "endDate" | "reason", { from: string | null; to: string | null }>> | null;
  createdAt: string;
}

export type RequestDetails = VacationRequest & { events: RequestEvent[] };

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface VacationInput {
  startDate: string;
  endDate: string;
  reason: string;
}

export type { Person };

export interface CalendarItem {
  id: string;
  requester: Person;
  startDate: string;
  endDate: string;
  days: number;
  status: "PENDING" | "APPROVED";
  version: number;
}

export interface Notification {
  id: string;
  type: "REQUEST_SUBMITTED" | "REQUEST_APPROVED" | "REQUEST_REJECTED";
  readAt: string | null;
  createdAt: string;
  request: { id: string; requester: Person; startDate: string; endDate: string; status: RequestStatus };
}
