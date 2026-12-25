import type { Module } from "vuex";
import * as api from "@/api/notifications";
import type { Notification } from "@/api/types";

export interface NotificationsState {
  items: Notification[];
  unreadCount: number;
  /** True until the first answer. */
  loading: boolean;
  failed: boolean;
}

const initialState = (): NotificationsState => ({ items: [], unreadCount: 0, loading: true, failed: false });

export function createNotificationsModule(): Module<NotificationsState, unknown> {
  // An answer to a question asked before sign-out must not reach the next person.
  let session = 0;

  return {
    namespaced: true,
    state: initialState,
    mutations: {
      reset(state) {
        session++;
        Object.assign(state, initialState());
      },
      loaded(state, { items, unreadCount }: { items: Notification[]; unreadCount: number }) {
        Object.assign(state, { items, unreadCount, loading: false, failed: false });
      },
      failed(state) {
        Object.assign(state, { loading: false, failed: true });
      },
    },
    actions: {
      async fetch({ commit }) {
        const asked = session;
        try {
          const answer = await api.listNotifications();
          if (asked === session) commit("loaded", answer);
        } catch {
          // The last known list stays on screen; the next refresh tries again.
          if (asked === session) commit("failed");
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
