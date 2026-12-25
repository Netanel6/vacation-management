import { client } from "./client";
import type { CalendarItem, Page, Person, RequestDetails, RequestStatus, VacationInput, VacationRequest } from "./types";

export interface ListQuery {
  status?: RequestStatus;
  page: number;
}

export const listMine = async (query: ListQuery) =>
  (await client.get<Page<VacationRequest>>("/vacation-requests/mine", { params: query })).data;

export const listAll = async (query: ListQuery & { userId?: string }) =>
  (await client.get<Page<VacationRequest>>("/vacation-requests", { params: query })).data;

export const listRequesters = async () => (await client.get<{ items: Person[] }>("/users")).data.items;

export const approveRequest = async (id: string, version: number) =>
  (await client.post<VacationRequest>(`/vacation-requests/${id}/approve`, { version })).data;

export const rejectRequest = async (id: string, version: number, comment: string) =>
  (await client.post<VacationRequest>(`/vacation-requests/${id}/reject`, { version, comment })).data;

/** Pending and approved vacations of the whole team that touch the range. */
export const listVacations = async (from: string, to: string) =>
  (await client.get<{ items: CalendarItem[] }>("/calendar", { params: { from, to } })).data.items;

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
