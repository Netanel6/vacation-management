import { Response } from "commoneventframework";
import type { CommonEvent } from "commoneventframework/dist/types/commonEvent";
import { z } from "zod";
import { requestNotFound } from "../domain/errors";
import type { Actor } from "../domain/types";
import { parseBody, parseQuery } from "../http/parse";
import { isoDate, text } from "../http/schemas";
import * as vacations from "../services/vacationService";

const vacation = z.object({
  startDate: isoDate,
  endDate: isoDate,
  reason: text()
    .trim()
    .max(500, "Use at most 500 characters")
    .nullish()
    .transform((value) => value || null),
});

const approval = z.object({ version: z.number().int().positive().optional() });
const rejection = approval.extend({ comment: text().max(500, "Use at most 500 characters").nullish() });

const listQuery = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED", "CANCELLED"], "Unknown status").optional(),
  page: z.coerce.number("Use a whole number").int("Use a whole number").min(1).max(1_000_000).default(1),
  pageSize: z.coerce.number("Use a whole number").int("Use a whole number").min(1).max(50, "Use at most 50").default(10),
});
const listAllQuery = listQuery.extend({ userId: z.uuid("Unknown user").optional() });

/** An id that is not a UUID cannot exist, and must not reach the database. */
function idOf(event: CommonEvent): string {
  const id = z.uuid().safeParse(event.pathParameters?.id);
  if (!id.success) throw requestNotFound();
  return id.data;
}

export const parseListMine = (event: CommonEvent) => parseQuery(listQuery, event);
export const parseListAll = (event: CommonEvent) => parseQuery(listAllQuery, event);
export const parseCreate = (event: CommonEvent) => parseBody(vacation, event.body);
export const parseId = (event: CommonEvent) => ({ id: idOf(event) });
export const parseUpdate = (event: CommonEvent) => ({ id: idOf(event), data: parseBody(vacation, event.body) });
export const parseApproval = (event: CommonEvent) => ({ id: idOf(event), ...parseBody(approval, event.body) });
export const parseRejection = (event: CommonEvent) => ({ id: idOf(event), ...parseBody(rejection, event.body) });

type Id = ReturnType<typeof parseId>;
type Update = ReturnType<typeof parseUpdate>;
type Approve = ReturnType<typeof parseApproval>;
type Reject = ReturnType<typeof parseRejection>;

export function listMine(query: ReturnType<typeof parseListMine>, _event: CommonEvent, actor: Actor) {
  return vacations.listMine(actor, query);
}

export function listAll(query: ReturnType<typeof parseListAll>, _event: CommonEvent, actor: Actor) {
  return vacations.listAll(actor, query);
}

export async function create(input: vacations.VacationInput, _event: CommonEvent, actor: Actor) {
  return new Response(201, await vacations.create(actor, input));
}

export function getOne({ id }: Id, _event: CommonEvent, actor: Actor) {
  return vacations.getById(actor, id);
}

export function update({ id, data }: Update, _event: CommonEvent, actor: Actor) {
  return vacations.update(actor, id, data);
}

export function cancel({ id }: Id, _event: CommonEvent, actor: Actor) {
  return vacations.cancel(actor, id);
}

export function approve({ id, version }: Approve, _event: CommonEvent, actor: Actor) {
  return vacations.decide(actor, id, "APPROVED", undefined, version);
}

export function reject({ id, comment, version }: Reject, _event: CommonEvent, actor: Actor) {
  return vacations.decide(actor, id, "REJECTED", comment ?? undefined, version);
}
