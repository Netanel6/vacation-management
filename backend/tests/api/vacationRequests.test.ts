import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDataSource, getDataSource } from "../../src/db/dataSource";
import { VacationRequest } from "../../src/db/entities/VacationRequest";
import { addDays, todayIn } from "../../src/domain/dates";
import type { RequestStatus } from "../../src/domain/types";
import { resetData, signedIn } from "../support/database";
import { request } from "../support/request";

const today = todayIn("Asia/Jerusalem");
const day = (offset: number) => addDays(today, offset);
const range = (from: number, to: number) => ({ startDate: day(from), endDate: day(to) });
const unknownId = "00000000-0000-4000-8000-000000000000";

let dana: { id: string; token: string };
let omer: { id: string; token: string };
let maya: { id: string; token: string };

beforeAll(async () => void (await getDataSource()));
afterAll(closeDataSource);
beforeEach(async () => {
  await resetData(await getDataSource());
  const dataSource = await getDataSource();
  dana = await signedIn(dataSource, "dana");
  omer = await signedIn(dataSource, "omer");
  maya = await signedIn(dataSource, "maya", "VALIDATOR");
});

const create = (body: unknown, token = dana.token) => request("POST", "/vacation-requests", { body, token });
const get = (id: string, token = dana.token) => request("GET", `/vacation-requests/${id}`, { token });
const edit = (id: string, body: unknown, token = dana.token) => request("PUT", `/vacation-requests/${id}`, { body, token });
const cancel = (id: string, token = dana.token) => request("POST", `/vacation-requests/${id}/cancel`, { token });
const approve = (id: string, token = maya.token, body: unknown = {}) =>
  request("POST", `/vacation-requests/${id}/approve`, { token, body });
const reject = (id: string, body: unknown = { comment: "Release week" }, token = maya.token) =>
  request("POST", `/vacation-requests/${id}/reject`, { token, body });

async function submitted(from = 10, to = 12, token = dana.token): Promise<string> {
  const response = await create(range(from, to), token);
  expect(response.status).toBe(201);
  return response.body.id;
}

/** Inserts directly, for states the API cannot create, such as a pending request that already started. */
async function stored(from: number, to: number, status: RequestStatus = "PENDING") {
  const saved = await (await getDataSource())
    .getRepository(VacationRequest)
    .save({ requesterId: dana.id, ...range(from, to), status, decisionComment: status === "REJECTED" ? "No" : null });
  return saved.id;
}

describe("submitting a request", () => {
  it("creates a pending request with a SUBMITTED event", async () => {
    const { status, body } = await create({ ...range(10, 12), reason: "  טיול משפחתי  " });
    expect(status).toBe(201);
    expect(body).toMatchObject({ ...range(10, 12), days: 3, status: "PENDING", reason: "טיול משפחתי", version: 1 });
    expect(body.requester).toEqual({ id: dana.id, fullName: "dana" });
    expect((await get(body.id)).body.events).toMatchObject([{ type: "SUBMITTED", actor: { id: dana.id } }]);
  });

  it.each([
    ["today, for one day", 0, 0, 201],
    ["a start in the past", -1, 2, 400],
    ["an end before the start", 5, 4, 400],
    ["more than 366 days", 1, 367, 400],
    ["a start more than two years ahead", 731, 731, 400],
  ])("handles %s", async (_name, from, to, status) => {
    expect((await create(range(from, to))).status).toBe(status);
  });

  it.each([
    ["missing dates", {}],
    ["a date that does not exist", { startDate: "2031-02-30", endDate: "2031-03-02" }],
    ["a date-time", { startDate: `${day(3)}T10:00:00Z`, endDate: day(4) }],
    ["a NUL character in the reason", { ...range(3, 4), reason: "a\u0000b" }],
    ["a long reason", { ...range(3, 4), reason: "x".repeat(501) }],
  ])("rejects %s", async (_name, body) => {
    expect(await create(body)).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_FAILED" } } });
  });

  it("cannot be done on behalf of someone else or with a chosen status", async () => {
    const { body } = await create({ ...range(10, 12), requesterId: omer.id, status: "APPROVED" });
    expect(body).toMatchObject({ status: "PENDING", requester: { id: dana.id } });
  });

  it("is refused to validators and anonymous callers", async () => {
    expect((await create(range(3, 4), maya.token)).status).toBe(403);
    expect((await request("POST", "/vacation-requests", { body: range(3, 4) })).status).toBe(401);
  });
});

describe("overlapping requests", () => {
  it.each([
    ["the same range", 10, 14],
    ["inside it", 11, 12],
    ["around it", 9, 15],
    ["touching its first day", 8, 10],
    ["touching its last day", 14, 16],
  ])("refuses %s", async (_name, from, to) => {
    await submitted(10, 14);
    expect(await create(range(from, to))).toMatchObject({ status: 409, body: { error: { code: "OVERLAP" } } });
  });

  it("allows adjacent days and another user's same days", async () => {
    await submitted(10, 14);
    await submitted(15, 16);
    await submitted(8, 9);
    await submitted(10, 14, omer.token);
  });

  it("frees the dates of rejected and cancelled requests, not approved ones", async () => {
    await stored(10, 12, "REJECTED");
    await stored(20, 22, "CANCELLED");
    await stored(30, 32, "APPROVED");
    await submitted(10, 12);
    await submitted(20, 22);
    expect((await create(range(31, 31))).status).toBe(409);
  });

  it("lets exactly one of two simultaneous requests through", async () => {
    const responses = await Promise.all([create(range(10, 12)), create(range(11, 13))]);
    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});

describe("editing", () => {
  it("updates the owner's pending request and records what changed", async () => {
    const id = await submitted(10, 12);
    const { status, body } = await edit(id, { ...range(11, 13), reason: "Moved" });
    expect(status).toBe(200);
    expect(body).toMatchObject({ ...range(11, 13), reason: "Moved", version: 2 });
    const events = (await get(id)).body.events;
    expect(events.map((e: { type: string }) => e.type)).toEqual(["SUBMITTED", "EDITED"]);
    expect(events[1].changes.startDate).toEqual({ from: day(10), to: day(11) });
  });

  it("changes nothing when nothing differs", async () => {
    const id = await submitted(10, 12);
    expect((await edit(id, range(10, 12))).body.version).toBe(1);
    expect((await get(id)).body.events).toHaveLength(1);
  });

  it("applies the same date and overlap rules, ignoring the request itself", async () => {
    const id = await submitted(10, 12);
    await submitted(20, 22);
    expect((await edit(id, range(10, 14))).status).toBe(200);
    expect((await edit(id, range(18, 20))).body.error.code).toBe("OVERLAP");
    expect((await edit(id, range(-2, 1))).body.error.code).toBe("INVALID_DATES");
    expect((await edit(id, range(5, 4))).body.error.code).toBe("INVALID_DATES");
  });
});

describe("cancelling", () => {
  it("keeps the request as CANCELLED and records it", async () => {
    const id = await submitted();
    expect(await cancel(id)).toMatchObject({ status: 200, body: { status: "CANCELLED" } });
    expect((await get(id)).body.events.at(-1)).toMatchObject({ type: "CANCELLED" });
  });

  it("works for a pending request whose start has passed", async () => {
    expect((await cancel(await stored(-3, -1))).status).toBe(200);
  });
});

describe("deciding", () => {
  it("approves, recording who and when", async () => {
    const id = await submitted();
    const { status, body } = await approve(id);
    expect(status).toBe(200);
    expect(body).toMatchObject({ status: "APPROVED", decidedBy: { id: maya.id }, decisionComment: null });
    expect(body.decidedAt).toEqual(expect.any(String));
    expect((await get(id)).body.events.at(-1)).toMatchObject({ type: "APPROVED", actor: { id: maya.id } });
  });

  it("rejects with a trimmed comment", async () => {
    const { body } = await reject(await submitted(), { comment: "  Release week  " });
    expect(body).toMatchObject({ status: "REJECTED", decisionComment: "Release week" });
  });

  it.each([{}, { comment: "" }, { comment: "   " }, { comment: null }])("refuses to reject with %j", async (body) => {
    const id = await submitted();
    expect(await reject(id, body)).toMatchObject({ status: 400, body: { error: { code: "COMMENT_REQUIRED" } } });
    expect((await get(id)).body.status).toBe("PENDING");
  });

  it("is refused to requesters, including the owner, and to anonymous callers", async () => {
    const id = await submitted();
    for (const token of [dana.token, omer.token]) {
      expect((await approve(id, token)).status).toBe(403);
      expect((await reject(id, { comment: "No" }, token)).status).toBe(403);
    }
    expect((await request("POST", `/vacation-requests/${id}/approve`)).status).toBe(401);
    expect((await get(id)).body.status).toBe("PENDING");
  });

  it("refuses a decision about dates that changed after the validator looked", async () => {
    const id = await submitted();
    await edit(id, range(15, 16));
    expect((await approve(id, maya.token, { version: 1 })).body.error.code).toBe("STALE");
    expect((await approve(id, maya.token, { version: 2 })).status).toBe(200);
  });

  it("lets only one of two simultaneous decisions win", async () => {
    const id = await submitted();
    const responses = await Promise.all([approve(id), reject(id)]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await get(id)).body.events).toHaveLength(2);
  });
});

describe("rejection comment input", () => {
  it("refuses a NUL character", async () => {
    expect((await reject(await submitted(), { comment: "a\u0000b" })).status).toBe(400);
  });
});

describe("deciding a request whose start has passed", () => {
  it.each(["approve", "reject"] as const)("can still %s it", async (action) => {
    const id = await stored(-3, 2);
    expect((await (action === "approve" ? approve(id) : reject(id))).status).toBe(200);
  });
});

describe("concurrency", () => {
  it("leaves one consistent result when an edit meets an approval", async () => {
    const id = await submitted();
    const [edited, approved] = await Promise.all([edit(id, range(20, 22)), approve(id, maya.token, { version: 1 })]);
    const { body } = await get(id);

    if (approved.status === 200) {
      expect(edited).toMatchObject({ status: 409, body: { error: { code: "NOT_PENDING" } } });
      expect(body).toMatchObject({ status: "APPROVED", ...range(10, 12) });
    } else {
      expect(approved).toMatchObject({ status: 409, body: { error: { code: "STALE" } } });
      expect(body).toMatchObject({ status: "PENDING", ...range(20, 22) });
    }
  });

  it("answers OVERLAP when only the database constraint catches the conflict", async () => {
    // A row inserted but not yet committed is invisible to the check, so the insert reaches the constraint.
    const other = (await getDataSource()).createQueryRunner();
    await other.connect();
    await other.startTransaction();
    try {
      await other.manager.insert(VacationRequest, { requesterId: dana.id, ...range(10, 12), status: "PENDING" });
      const pending = create(range(11, 13));
      await new Promise((resolve) => setTimeout(resolve, 300));
      await other.commitTransaction();
      expect(await pending).toMatchObject({ status: 409, body: { error: { code: "OVERLAP" } } });
    } finally {
      if (other.isTransactionActive) await other.rollbackTransaction();
      await other.release();
    }
  });
});

describe("only pending requests can change", () => {
  it.each(["APPROVED", "REJECTED", "CANCELLED"] as const)("a %s request is final", async (status) => {
    const id = await stored(10, 12, status);
    for (const attempt of [edit(id, range(10, 11)), cancel(id), approve(id), reject(id)]) {
      expect(await attempt).toMatchObject({ status: 409, body: { error: { code: "NOT_PENDING" } } });
    }
    expect((await get(id)).body.status).toBe(status);
  });
});

describe("ownership", () => {
  it("lets only the owner and validators see a request", async () => {
    const id = await submitted();
    expect((await get(id)).status).toBe(200);
    expect((await get(id, maya.token)).status).toBe(200);
    expect((await get(id, omer.token)).status).toBe(403);
    expect((await request("GET", `/vacation-requests/${id}`)).status).toBe(401);
  });

  it.each([
    ["another requester", () => omer.token],
    ["a validator", () => maya.token],
  ])("does not let %s edit or cancel it", async (_name, token) => {
    const id = await submitted();
    expect((await edit(id, range(15, 16), token())).status).toBe(403);
    expect((await cancel(id, token())).status).toBe(403);
    expect((await get(id)).body).toMatchObject({ status: "PENDING", ...range(10, 12) });
  });

  it("requires a signed-in user to edit or cancel", async () => {
    const id = await submitted();
    expect((await request("PUT", `/vacation-requests/${id}`, { body: range(15, 16) })).status).toBe(401);
    expect((await request("POST", `/vacation-requests/${id}/cancel`)).status).toBe(401);
  });

  it.each([unknownId, "not-a-uuid", "1'; DROP TABLE users;--"])("answers 404 for the id %s", async (id) => {
    for (const attempt of [get(id), edit(id, range(3, 4)), cancel(id), approve(id), reject(id)]) {
      expect((await attempt).status).toBe(404);
    }
  });
});
