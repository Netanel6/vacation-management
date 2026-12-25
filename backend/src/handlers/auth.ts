import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { z } from "zod";
import type { Actor } from "../domain/types";
import { parseBody } from "../http/parse";
import { text } from "../http/schemas";
import * as authService from "../services/authService";

const credentials = z.object({
  email: text("Email is required").trim().min(1, "Email is required").max(254),
  password: z.string("Password is required").min(1, "Password is required").max(128),
});

export const parseLogin = (event: CommonEvent) => parseBody(credentials, event.body);

export function login(input: z.infer<typeof credentials>) {
  return authService.login(input.email, input.password);
}

export async function me(_input: unknown, _event: CommonEvent, actor: Actor) {
  return actor;
}
