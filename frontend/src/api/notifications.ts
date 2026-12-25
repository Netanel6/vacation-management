import { client } from "./client";
import type { Notification } from "./types";

export const listNotifications = async () =>
  (await client.get<{ items: Notification[]; unreadCount: number }>("/notifications")).data;

/** Without ids, all of the caller's notifications are marked. */
export const markRead = async (ids?: string[]) =>
  (await client.post<{ unreadCount: number }>("/notifications/read", { ids })).data;
