import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDataSource, getDataSource } from "../../src/db/dataSource";
import { VacationRequest } from "../../src/db/entities/VacationRequest";
import type { RequestStatus } from "../../src/domain/types";
import { resetData, signedIn } from "../support/database";
import { request } from "../support/request";

type User = Awaited<ReturnType<typeof signedIn>>;
let dana: User;
let omer: User;
let maya: User;

afterAll(closeDataSource);
beforeEach(async () => {
  const dataSource = await getDataSource();
  await resetData(dataSource);
  dana = await signedIn(dataSource, "dana");
  omer = await signedIn(dataSource, "omer");
  maya = await signedIn(dataSource, "maya", "VALIDATOR");
});

/** `minute` sets the creation time, so the expected order is explicit. */
async function stored(owner: User, minute: number, status: RequestStatus = "PENDING", id?: string) {
  const date = `2031-03-${String(minute + 1).padStart(2, "0")}`;
  const saved = await (await getDataSource()).getRepository(VacationRequest).save({
    id,
    requesterId: owner.id,
    startDate: date,
    endDate: date,
    status,
    decisionComment: status === "REJECTED" ? "No" : null,
    createdAt: new Date(Date.UTC(2030, 0, 1, 0, minute)),
  });
  return saved.id;
}

const all = (query = "", token = maya.token) => request("GET", `/vacation-requests${query}`, { token });
const mine = (query = "", token = dana.token) => request("GET", `/vacation-requests/mine${query}`, { token });
const ids = (response: { body: { items: { id: string }[] } }) => response.body.items.map((item) => item.id);

describe("my requests", () => {
  it("returns only the caller's requests, newest first, without cancelled ones", async () => {
    const first = await stored(dana, 1);
    const second = await stored(dana, 2, "REJECTED");
    await stored(dana, 3, "CANCELLED");
    await stored(omer, 4);

    const response = await mine();
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ page: 1, pageSize: 10, total: 2 });
    expect(ids(response)).toEqual([second, first]);
    expect(response.body.items[0]).toMatchObject({ requester: { id: dana.id }, days: 1, decisionComment: "No" });
  });

  it("filters by status, including cancelled", async () => {
    await stored(dana, 1);
    const cancelled = await stored(dana, 2, "CANCELLED");
    expect(ids(await mine("?status=CANCELLED"))).toEqual([cancelled]);
  });

  it("cannot be widened to another user's requests", async () => {
    await stored(omer, 1);
    expect((await mine(`?userId=${omer.id}`)).body.total).toBe(0);
  });

  it("is refused to validators and anonymous callers", async () => {
    expect((await mine("", maya.token)).status).toBe(403);
    expect((await request("GET", "/vacation-requests/mine")).status).toBe(401);
  });
});

describe("all requests", () => {
  it("filters by status and by user, together", async () => {
    const pending = await stored(dana, 1);
    const approved = await stored(dana, 2, "APPROVED");
    const other = await stored(omer, 3);

    expect(ids(await all())).toEqual([other, approved, pending]);
    expect(ids(await all("?status=PENDING"))).toEqual([other, pending]);
    expect(ids(await all(`?userId=${dana.id}`))).toEqual([approved, pending]);
    expect(ids(await all(`?userId=${dana.id}&status=APPROVED`))).toEqual([approved]);
  });

  it("pages through the results, breaking ties by id", async () => {
    const low = await stored(dana, 1, "PENDING", "00000000-0000-4000-8000-000000000001");
    const high = await stored(omer, 1, "PENDING", "00000000-0000-4000-8000-000000000002");
    const newest = await stored(dana, 5);

    const first = await all("?pageSize=2");
    expect(first.body).toMatchObject({ page: 1, pageSize: 2, total: 3 });
    expect(ids(first)).toEqual([newest, high]);
    expect(ids(await all("?pageSize=2&page=2"))).toEqual([low]);
    expect(ids(await all("?pageSize=2&page=3"))).toEqual([]);
  });

  it("decodes query values and ignores empty ones", async () => {
    await stored(dana, 1);
    expect((await all("?status=%50ENDING&userId=&page=")).body.total).toBe(1);
  });

  it.each(["?status=DONE", "?page=0", "?page=1.5", "?page=abc", "?pageSize=51", "?pageSize=0", "?userId=1", "?page=1e30"])(
    "rejects %s",
    async (query) => {
      expect(await all(query)).toMatchObject({ status: 400, body: { error: { code: "VALIDATION_FAILED" } } });
    },
  );

  it("answers 400 to a malformed encoding", async () => {
    expect((await all("?status=%E0%A4%A")).status).toBe(400);
  });

  it("is refused to requesters and anonymous callers", async () => {
    expect((await all("", dana.token)).status).toBe(403);
    expect((await request("GET", "/vacation-requests")).status).toBe(401);
  });
});

describe("users", () => {
  it("lists the requesters by name, without private fields", async () => {
    const response = await request("GET", "/users", { token: maya.token });
    expect(response.status).toBe(200);
    expect(response.body.items).toEqual([
      { id: dana.id, fullName: "dana" },
      { id: omer.id, fullName: "omer" },
    ]);
  });

  it("is refused to requesters and anonymous callers", async () => {
    expect((await request("GET", "/users", { token: dana.token })).status).toBe(403);
    expect((await request("GET", "/users")).status).toBe(401);
  });
});
