import { EntityManager, In, LessThanOrEqual, MoreThanOrEqual, Not, QueryFailedError } from "typeorm";
import { getDataSource } from "../db/dataSource";
import { RequestEvent } from "../db/entities/RequestEvent";
import { User } from "../db/entities/User";
import { VacationRequest } from "../db/entities/VacationRequest";
import { todayIn } from "../domain/dates";
import { AppError, forbidden, overlap, requestNotFound } from "../domain/errors";
import type { Actor, RequestEventType, RequestStatus } from "../domain/types";
import { assertValidDates, requireComment, requireOwner, requirePending, requireRole } from "../domain/vacationRules";
import { notifyRequester, notifyValidators } from "./notificationService";
import { toEventDto, toRequestDto } from "./vacationDto";

export interface VacationInput {
  startDate: string;
  endDate: string;
  reason: string | null;
}

export type Decision = "APPROVED" | "REJECTED";

export interface ListQuery {
  status?: RequestStatus;
  userId?: string;
  page: number;
  pageSize: number;
}

const today = () => todayIn(process.env.APP_TIME_ZONE ?? "Asia/Jerusalem");

/** Runs one change atomically. The database overlap constraint is the safety net behind the explicit check. */
async function inTransaction<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
  try {
    return await (await getDataSource()).transaction(work);
  } catch (error) {
    if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === "23P01") throw overlap();
    throw error;
  }
}

/** Serialises everything that changes one user's date ranges, so two requests cannot both pass the overlap check. */
async function lockCalendarOf(manager: EntityManager, userId: string): Promise<void> {
  await manager.findOne(User, { where: { id: userId }, lock: { mode: "for_no_key_update" } });
}

async function lockRequest(manager: EntityManager, id: string): Promise<VacationRequest> {
  const request = await manager.findOne(VacationRequest, { where: { id }, lock: { mode: "pessimistic_write" } });
  if (!request) throw requestNotFound();
  return request;
}

async function assertNoOverlap(manager: EntityManager, requesterId: string, input: VacationInput, ignoreId?: string) {
  const conflict = await manager.exists(VacationRequest, {
    where: {
      requesterId,
      status: In(["PENDING", "APPROVED"]),
      startDate: LessThanOrEqual(input.endDate),
      endDate: MoreThanOrEqual(input.startDate),
      ...(ignoreId && { id: Not(ignoreId) }),
    },
  });
  if (conflict) throw overlap();
}

async function record(
  manager: EntityManager,
  requestId: string,
  actor: Actor,
  type: RequestEventType,
  changes: Record<string, unknown> | null = null,
) {
  await manager.insert(RequestEvent, { requestId, actorId: actor.id, type, changes: changes as never });
}

async function load(manager: EntityManager, id: string) {
  const request = await manager.findOne(VacationRequest, { where: { id }, relations: { requester: true, decidedBy: true } });
  if (!request) throw requestNotFound();
  return request;
}

export function create(actor: Actor, input: VacationInput) {
  requireRole(actor, "REQUESTER");
  assertValidDates(input.startDate, input.endDate, today());

  return inTransaction(async (manager) => {
    await lockCalendarOf(manager, actor.id);
    await assertNoOverlap(manager, actor.id, input);
    const { id } = await manager.save(VacationRequest, { ...input, requesterId: actor.id, status: "PENDING" as const });
    await record(manager, id, actor, "SUBMITTED");
    await notifyValidators(manager, id);
    return toRequestDto(await load(manager, id));
  });
}

export function update(actor: Actor, id: string, input: VacationInput) {
  return inTransaction(async (manager) => {
    // Same lock order as create: the user first, then the request.
    await lockCalendarOf(manager, actor.id);
    const request = await lockRequest(manager, id);
    requireOwner(actor, request.requesterId);
    requirePending(request.status);
    assertValidDates(input.startDate, input.endDate, today());
    await assertNoOverlap(manager, actor.id, input, id);

    const changes: Record<string, { from: unknown; to: unknown }> = {};
    for (const key of ["startDate", "endDate", "reason"] as const) {
      if (request[key] !== input[key]) changes[key] = { from: request[key], to: input[key] };
    }
    if (Object.keys(changes).length) {
      await manager.save(Object.assign(request, input));
      await record(manager, id, actor, "EDITED", changes);
    }
    return toRequestDto(await load(manager, id));
  });
}

export function cancel(actor: Actor, id: string) {
  return inTransaction(async (manager) => {
    const request = await lockRequest(manager, id);
    requireOwner(actor, request.requesterId);
    requirePending(request.status);
    await manager.save(Object.assign(request, { status: "CANCELLED" as const }));
    await record(manager, id, actor, "CANCELLED");
    return toRequestDto(await load(manager, id));
  });
}

/** `version` is the version the validator was looking at. A mismatch means the owner edited it meanwhile. */
export function decide(actor: Actor, id: string, decision: Decision, comment?: string, version?: number) {
  requireRole(actor, "VALIDATOR");
  const decisionComment = decision === "REJECTED" ? requireComment(comment) : null;

  return inTransaction(async (manager) => {
    const request = await lockRequest(manager, id);
    requirePending(request.status);
    if (version !== undefined && version !== request.version) {
      throw new AppError(409, "STALE", "This request changed after you opened it. Review it again.");
    }
    await manager.save(
      Object.assign(request, { status: decision, decisionComment, decidedById: actor.id, decidedAt: new Date() }),
    );
    await record(manager, id, actor, decision);
    await notifyRequester(manager, request.requesterId, id, decision);
    return toRequestDto(await load(manager, id));
  });
}

/** Newest first. Cancelled requests are listed only when asked for by status. */
async function list({ status, userId, page, pageSize }: ListQuery) {
  const [requests, total] = await (await getDataSource()).getRepository(VacationRequest).findAndCount({
    where: { status: status ?? Not("CANCELLED" as const), ...(userId && { requesterId: userId }) },
    relations: { requester: true, decidedBy: true },
    order: { createdAt: "DESC", id: "DESC" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });
  return { items: requests.map(toRequestDto), page, pageSize, total };
}

export function listMine(actor: Actor, query: Omit<ListQuery, "userId">) {
  requireRole(actor, "REQUESTER");
  return list({ ...query, userId: actor.id });
}

export function listAll(actor: Actor, query: ListQuery) {
  requireRole(actor, "VALIDATOR");
  return list(query);
}

export async function getById(actor: Actor, id: string) {
  const dataSource = await getDataSource();
  const request = await load(dataSource.manager, id);
  if (actor.role !== "VALIDATOR" && request.requesterId !== actor.id) throw forbidden();
  const events = await dataSource.getRepository(RequestEvent).find({
    where: { requestId: id },
    relations: { actor: true },
    order: { createdAt: "ASC", id: "ASC" },
  });
  return { ...toRequestDto(request), events: events.map(toEventDto) };
}
