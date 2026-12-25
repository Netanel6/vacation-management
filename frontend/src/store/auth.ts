import type { Module } from "vuex";
import * as api from "@/api/auth";
import type { Session, User } from "@/api/types";

const STORAGE_KEY = "vacation.session";

export interface AuthState {
  token: string | null;
  user: User | null;
  /** Whether the stored token has been checked with the server since the page loaded. */
  verified: boolean;
  /** The server refused the stored token; the login page says so. */
  expired: boolean;
}

function storedSession(): Session | null {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Session | null;
    return session?.token && session.user ? session : null;
  } catch {
    return null;
  }
}

export function createAuthModule(): Module<AuthState, unknown> {
  const session = storedSession();
  return {
    namespaced: true,
    state: () => ({ token: session?.token ?? null, user: session?.user ?? null, verified: false, expired: false }),
    mutations: {
      signedIn(state, { token, user }: Session) {
        Object.assign(state, { token, user, verified: true, expired: false });
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
      },
      signedOut(state, reason?: "expired") {
        Object.assign(state, { token: null, user: null, verified: false, expired: reason === "expired" });
        localStorage.removeItem(STORAGE_KEY);
      },
    },
    actions: {
      async login({ commit }, { email, password }: { email: string; password: string }) {
        commit("signedIn", await api.login(email, password));
      },
      /** Refreshes the stored user once. An expired token is handled by the Axios interceptor. */
      async verify({ commit, state }) {
        const { token } = state;
        if (!token || state.verified) return;
        try {
          const user = await api.fetchCurrentUser();
          // A sign-out while the answer was on its way wins over it.
          if (state.token === token) commit("signedIn", { token, user });
        } catch {
          // Offline: keep the session. The pages report their own loading errors.
        }
      },
      logout({ commit }) {
        commit("signedOut");
      },
    },
  };
}
