import { unauthenticated } from "../domain/errors";
import type { Actor } from "../domain/types";
import { authenticate } from "../services/authService";

export function authenticateRequest(headers: Record<string, string | undefined> | undefined): Promise<Actor> {
  // Node lowercases header names; API Gateway may not.
  const header = Object.entries(headers ?? {}).find(([name]) => name.toLowerCase() === "authorization")?.[1];
  const token = /^Bearer (\S+)$/.exec(header ?? "")?.[1];
  if (!token) throw unauthenticated();
  return authenticate(token);
}
