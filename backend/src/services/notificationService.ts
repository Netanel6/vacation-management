import { EntityManager, In, IsNull } from "typeorm";
import { getDataSource } from "../db/dataSource";
import { Notification } from "../db/entities/Notification";
import { User } from "../db/entities/User";
import type { Actor } from "../domain/types";

const LATEST = 20;

// The two writers take the caller's transaction, so a notification exists only if the change it announces does.

export async function notifyValidators(manager: EntityManager, requestId: string): Promise<void> {
  const validators = await manager.findBy(User, { role: "VALIDATOR" });
  if (!validators.length) return;
  await manager.insert(
    Notification,
    validators.map(({ id }) => ({ recipientId: id, requestId, type: "REQUEST_SUBMITTED" as const })),
  );
}

export async function notifyRequester(
  manager: EntityManager,
  requesterId: string,
  requestId: string,
  decision: "APPROVED" | "REJECTED",
): Promise<void> {
  await manager.insert(Notification, { recipientId: requesterId, requestId, type: `REQUEST_${decision}` as const });
}

const unread = async (recipientId: string) =>
  (await getDataSource()).getRepository(Notification).countBy({ recipientId, readAt: IsNull() });

/** The caller's latest notifications. The request is shown as it is now, not as it was when they were sent. */
export async function listFor(actor: Actor) {
  const notifications = await (await getDataSource()).getRepository(Notification).find({
    where: { recipientId: actor.id },
    relations: { request: { requester: true } },
    order: { createdAt: "DESC", id: "DESC" },
    take: LATEST,
  });
  return {
    items: notifications.map(({ id, type, readAt, createdAt, request }) => ({
      id,
      type,
      readAt,
      createdAt,
      request: {
        id: request!.id,
        requester: { id: request!.requester!.id, fullName: request!.requester!.fullName },
        startDate: request!.startDate,
        endDate: request!.endDate,
        status: request!.status,
      },
    })),
    unreadCount: await unread(actor.id),
  };
}

/** Marks the caller's notifications as read: the given ones, or all of them. Other people's ids are ignored. */
export async function markRead(actor: Actor, ids?: string[]) {
  await (await getDataSource())
    .getRepository(Notification)
    .update({ recipientId: actor.id, readAt: IsNull(), ...(ids && { id: In(ids) }) }, { readAt: new Date() });
  return { unreadCount: await unread(actor.id) };
}
