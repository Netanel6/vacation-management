import { client } from "./client";
import type { Session, User } from "./types";

export const login = async (email: string, password: string) =>
  (await client.post<Session>("/auth/login", { email, password })).data;

export const fetchCurrentUser = async () => (await client.get<User>("/auth/me")).data;
