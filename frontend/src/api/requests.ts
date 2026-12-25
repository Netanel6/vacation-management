import { client } from "./client";
import type { Page, RequestDetails, RequestStatus, VacationInput, VacationRequest } from "./types";

export interface ListQuery {
  status?: RequestStatus;
  page: number;
}

export const listMine = async (query: ListQuery) =>
  (await client.get<Page<VacationRequest>>("/vacation-requests/mine", { params: query })).data;

export const getRequest = async (id: string) =>
  (await client.get<RequestDetails>(`/vacation-requests/${encodeURIComponent(id)}`)).data;

export const createRequest = async (input: VacationInput) =>
  (await client.post<VacationRequest>("/vacation-requests", input)).data;

export const updateRequest = async (id: string, input: VacationInput) =>
  (await client.put<VacationRequest>(`/vacation-requests/${id}`, input)).data;

export const cancelRequest = async (id: string) =>
  (await client.post<VacationRequest>(`/vacation-requests/${id}/cancel`)).data;

/** Fetched through Axios, because a plain link would not carry the token. */
export const exportCalendar = async () => (await client.get<Blob>("/calendar/export.ics", { responseType: "blob" })).data;
