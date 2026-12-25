import type { Commit, Module } from "vuex";
import { ApiError } from "@/api/client";
import * as api from "@/api/requests";
import type { Page, Person, RequestDetails, VacationInput, VacationRequest } from "@/api/types";

export interface RequestsState {
  items: VacationRequest[];
  total: number;
  pageSize: number;
  loading: boolean;
  error: string | null;
  selected: RequestDetails | null;
  selectedError: string | null;
  /** The people a validator can filter by. */
  requesters: Person[];
}

const initialState = (): RequestsState => ({
  items: [],
  total: 0,
  pageSize: 10,
  loading: true,
  error: null,
  selected: null,
  selectedError: null,
  requesters: [],
});

const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : "Something went wrong");

export function createRequestsModule(): Module<RequestsState, unknown> {
  // Only the answer to the latest question may change the screen.
  let listCall = 0;
  let detailsCall = 0;

  async function loadList(commit: Commit, ask: () => Promise<Page<VacationRequest>>) {
    const call = ++listCall;
    commit("listPending");
    try {
      const page = await ask();
      if (call === listCall) commit("listLoaded", page);
    } catch (error) {
      if (call === listCall) commit("listFailed", messageOf(error));
    }
  }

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
      requestersLoaded(state, requesters: Person[]) {
        state.requesters = requesters;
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
      fetchMine({ commit }, query: api.ListQuery) {
        return loadList(commit, () => api.listMine(query));
      },
      fetchAll({ commit }, query: api.ListQuery & { userId?: string }) {
        return loadList(commit, () => api.listAll(query));
      },
      async fetchRequesters({ commit, state }) {
        if (state.requesters.length) return;
        try {
          commit("requestersLoaded", await api.listRequesters());
        } catch {
          // Only the name filter is affected; the list reports its own errors, and the next visit retries.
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
      approve(_context, { id, version }: { id: string; version: number }) {
        return api.approveRequest(id, version);
      },
      reject(_context, { id, version, comment }: { id: string; version: number; comment: string }) {
        return api.rejectRequest(id, version, comment);
      },
    },
  };
}
