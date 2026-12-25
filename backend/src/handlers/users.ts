import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import type { Actor } from "../domain/types";
import * as userService from "../services/userService";

export function list(_input: unknown, _event: CommonEvent, actor: Actor) {
  return userService.listRequesters(actor);
}
