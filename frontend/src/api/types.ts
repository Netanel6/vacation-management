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
