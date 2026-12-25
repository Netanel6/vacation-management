import type { InjectionKey } from "vue";
import { createStore, useStore as baseUseStore, type Store } from "vuex";
import { createAuthModule, type AuthState } from "./auth";
import { createCalendarModule, type CalendarState } from "./calendar";
import { createNotificationsModule, type NotificationsState } from "./notifications";
import { createRequestsModule, type RequestsState } from "./requests";

export interface RootState {
  auth: AuthState;
  requests: RequestsState;
  calendar: CalendarState;
  notifications: NotificationsState;
}

export const storeKey: InjectionKey<Store<RootState>> = Symbol("store");

export const createAppStore = () =>
  createStore<RootState>({
    modules: {
      auth: createAuthModule(),
      requests: createRequestsModule(),
      calendar: createCalendarModule(),
      notifications: createNotificationsModule(),
    },
    plugins: [
      // One person's data must not be on screen for the next one who signs in.
      (store) =>
        void store.subscribe(({ type }) => {
          if (type !== "auth/signedOut") return;
          store.commit("requests/reset");
          store.commit("calendar/reset");
          store.commit("notifications/reset");
        }),
    ],
  });

export const useStore = () => baseUseStore(storeKey);
