import type { InjectionKey } from "vue";
import { createStore, useStore as baseUseStore, type Store } from "vuex";
import { createAuthModule, type AuthState } from "./auth";

export interface RootState {
  auth: AuthState;
}

export const storeKey: InjectionKey<Store<RootState>> = Symbol("store");

export const createAppStore = () => createStore<RootState>({ modules: { auth: createAuthModule() } });

export const useStore = () => baseUseStore(storeKey);
