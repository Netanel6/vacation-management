import type { Module } from "vuex";
import * as api from "@/api/notifications";
import type { Notification } from "@/api/types";

export interface NotificationsState {
  items: Notification[];
  unreadCount: number;
  /** True until the first answer. */
  loading: boolean;
  failed: boolean;
  /** Counts opened notifications, so the list behind one can refetch. */
  followed: number;
}

const initialState = (): NotificationsState => ({ items: [], unreadCount: 0, loading: true, failed: false, followed: 0 });

export function createNotificationsModule(): Module<NotificationsState, unknown> {
  // Only the answer to the latest question counts: an older one may predate "mark as read" or a sign-out.
  let latest = 0;

  return {
    namespaced: true,
    state: initialState,
    mutations: {
      reset(state) {
        latest++;
        Object.assign(state, initialState());
      },
      loaded(state, { items, unreadCount }: { items: Notification[]; unreadCount: number }) {
        Object.assign(state, { items, unreadCount, loading: false, failed: false });
      },
      followed(state) {
        state.followed++;
      },
      failed(state) {
        Object.assign(state, { loading: false, failed: true });
      },
    },
    actions: {
      async fetch({ commit }) {
        const asked = ++latest;
        try {
          const answer = await api.listNotifications();
          if (asked === latest) commit("loaded", answer);
        } catch {
          // The last known list stays on screen; the next refresh tries again.
          if (asked === latest) commit("failed");
        }
      },
      /** Marks the given notifications, or all of them, then reads the list again. */
      async markRead({ dispatch }, ids?: string[]) {
        try {
          await api.markRead(ids);
        } catch {
          // They stay unread, which is what the list will show.
        }
        await dispatch("fetch");
      },
    },
  };
}
