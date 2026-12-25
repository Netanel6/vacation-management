export type Role = "REQUESTER" | "VALIDATOR";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
export type RequestEventType = "SUBMITTED" | "EDITED" | "APPROVED" | "REJECTED" | "CANCELLED";
export type NotificationType = "REQUEST_SUBMITTED" | "REQUEST_APPROVED" | "REQUEST_REJECTED";

/** The signed-in user, as every service receives it. */
export interface Actor {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}
