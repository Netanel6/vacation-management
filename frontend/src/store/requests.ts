import type { Module } from "vuex";
import { ApiError } from "@/api/client";
import * as api from "@/api/requests";
import type { RequestDetails, VacationInput, VacationRequest } from "@/api/types";

export interface RequestsState {
  items: VacationRequest[];
  total: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
  selected: RequestDetails | null;
  selectedError: string | null;
}

const initialState = (): RequestsState => ({
  items: [],
  total: 0,
  pageSize: 10,
  loading: true,
  error: null,
  selected: null,
  selectedError: null,
});

const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong");

export function createRequestsModule(): Module<RequestsState, unknown> {
  // Only the answer to the latest question may change the screen.
  let listCall = 0;
  let detailsCall = 0;

  return {
    namespaced: true,
    state: initialState,
    mutations: {
      reset(state) {
        listCall++;
        detailsCall++;
        Object.assign(state, initialState());
      },
      listPending(state) {
        state.loading = true;
        state.error = null;
      },
      listLoaded(state, { items, total, pageSize }: { items: VacationRequest[]; total: number; pageSize: number }) {
        Object.assign(state, { items, total, pageSize, loading: false });
      },
      listFailed(state, message: string) {
        Object.assign(state, { items: [], total: 0, loading: false, error: message });
      },
      selected(state, request: RequestDetails | null) {
        state.selected = request;
        state.selectedError = null;
      },
      selectedFailed(state, message: string) {
        state.selectedError = message;
      },
    },
    actions: {
      async fetchMine({ commit }, query: api.ListQuery) {
        const call = ++listCall;
        commit("listPending");
        try {
          const page = await api.listMine(query);
          if (call === listCall) commit("listLoaded", page);
        } catch (error) {
          if (call === listCall) commit("listFailed", messageOf(error));
        }
      },
      async fetchOne({ commit, state }, id: string) {
        const call = ++detailsCall;
        // Keep what is on screen while the same request is refreshed.
        if (state.selected?.id !== id) commit("selected", null);
        try {
          const request = await api.getRequest(id);
          if (call === detailsCall) commit("selected", request);
        } catch (error) {
          if (call === detailsCall) commit("selectedFailed", messageOf(error));
        }
      },
      // Changes throw, so the form that asked can show the error. The views refetch afterwards.
      create(_context, input: VacationInput) {
        return api.createRequest(input);
      },
      update(_context, { id, input }: { id: string; input: VacationInput }) {
        return api.updateRequest(id, input);
      },
      cancel(_context, id: string) {
        return api.cancelRequest(id);
      },
    },
  };
}
