import type { Module } from "vuex";
import { ApiError } from "@/api/client";
import { listVacations } from "@/api/requests";
import type { CalendarItem } from "@/api/types";

export interface CalendarState {
  /** The range the items answer for, as `from/to`. */
  range: string;
  items: CalendarItem[];
  loading: boolean;
  error: string | null;
}

const initialState = (): CalendarState => ({ range: "", items: [], loading: true, error: null });

export function createCalendarModule(): Module<CalendarState, unknown> {
  // Only the answer to the latest question may change the screen.
  let latest = 0;

  return {
    namespaced: true,
    state: initialState,
    mutations: {
      reset(state) {
        latest++;
        Object.assign(state, initialState());
      },
      pending(state, range: string) {
        // The same range refreshed keeps what is on screen.
        if (state.range !== range || state.error) Object.assign(state, { range, items: [], loading: true, error: null });
      },
      loaded(state, items: CalendarItem[]) {
        Object.assign(state, { items, loading: false, error: null });
      },
      failed(state, message: string) {
        Object.assign(state, { items: [], loading: false, error: message });
      },
    },
    actions: {
      async fetch({ commit }, { from, to }: { from: string; to: string }) {
        const call = ++latest;
        commit("pending", `${from}/${to}`);
        try {
          const items = await listVacations(from, to);
          if (call === latest) commit("loaded", items);
        } catch (error) {
          if (call === latest) commit("failed", error instanceof ApiError ? error.message : "Something went wrong");
        }
      },
    },
  };
}
