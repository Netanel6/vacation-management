import { sign, verify } from "jsonwebtoken";
import { unauthenticated } from "../domain/errors";

const LIFETIME = "8h";

function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET must be set to at least 32 characters");
  return value;
}

export function issueToken(userId: string): string {
  return sign({}, secret(), { algorithm: "HS256", subject: userId, expiresIn: LIFETIME });
}

/** Returns the user id of a valid token. */
export function readToken(token: string): string {
  const key = secret();
  try {
    const payload = verify(token, key, { algorithms: ["HS256"] });
    if (typeof payload !== "string" && payload.sub) return payload.sub;
  } catch {
    // Expired, tampered with or signed with another key: all are the same to the caller.
  }
  throw unauthenticated();
}
