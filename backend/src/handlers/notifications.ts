import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { z } from "zod";
import type { Actor } from "../domain/types";
import { parseBody } from "../http/parse";
import * as notifications from "../services/notificationService";

const readBody = z.object({ ids: z.array(z.uuid("Unknown notification")).max(100, "Send at most 100 ids").optional() });

export const parseRead = (event: CommonEvent) => parseBody(readBody, event.body);

export function list(_input: unknown, _event: CommonEvent, actor: Actor) {
  return notifications.listFor(actor);
}

export function read({ ids }: z.infer<typeof readBody>, _event: CommonEvent, actor: Actor) {
  return notifications.markRead(actor, ids);
}
