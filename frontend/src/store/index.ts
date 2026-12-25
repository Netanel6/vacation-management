import type { InjectionKey } from "vue";
import { createStore, useStore as baseUseStore, type Store } from "vuex";
import { createAuthModule, type AuthState } from "./auth";
import { createRequestsModule, type RequestsState } from "./requests";

export interface RootState {
  auth: AuthState;
  requests: RequestsState;
}

export const storeKey: InjectionKey<Store<RootState>> = Symbol("store");

export const createAppStore = () =>
  createStore<RootState>({
    modules: { auth: createAuthModule(), requests: createRequestsModule() },
    plugins: [
      // One person's data must not be on screen for the next one who signs in.
      (store) => void store.subscribe(({ type }) => type === "auth/signedOut" && store.commit("requests/reset")),
    ],
  });

export const useStore = () => baseUseStore(storeKey);
