import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { closeDataSource, getDataSource } from "../../src/db/dataSource";
import { Notification } from "../../src/db/entities/Notification";
import { addDays, todayIn } from "../../src/domain/dates";
import { resetData, signedIn } from "../support/database";
import { request } from "../support/request";

const today = todayIn("Asia/Jerusalem");
const range = (from: number, to: number) => ({ startDate: addDays(today, from), endDate: addDays(today, to) });

type User = Awaited<ReturnType<typeof signedIn>>;
let dana: User;
let omer: User;
let maya: User;
let avi: User;

afterAll(closeDataSource);
beforeEach(async () => {
  const dataSource = await getDataSource();
  await resetData(dataSource);
  dana = await signedIn(dataSource, "dana");
  omer = await signedIn(dataSource, "omer");
  maya = await signedIn(dataSource, "maya", "VALIDATOR");
  avi = await signedIn(dataSource, "avi", "VALIDATOR");
});

const list = async (user: User) => (await request("GET", "/notifications", { token: user.token })).body;
const read = (user: User, body?: unknown) => request("POST", "/notifications/read", { token: user.token, body });

async function submitted(from = 10, to = 12): Promise<string> {
  const response = await request("POST", "/vacation-requests", { token: dana.token, body: range(from, to) });
  expect(response.status).toBe(201);
  return response.body.id;
}

describe("notifications", () => {
  it("tells every validator about a new request, and nobody else", async () => {
    const id = await submitted();
    for (const validator of [maya, avi]) {
      const body = await list(validator);
      expect(body.unreadCount).toBe(1);
      expect(body.items).toMatchObject([
        { type: "REQUEST_SUBMITTED", readAt: null, request: { id, requester: { fullName: "dana" }, status: "PENDING" } },
      ]);
    }
    expect((await list(dana)).items).toEqual([]);
    expect((await list(omer)).items).toEqual([]);
  });

  it.each([
    ["approve", "REQUEST_APPROVED"],
    ["reject", "REQUEST_REJECTED"],
  ])("tells the requester about a decision: %s", async (action, type) => {
    const id = await submitted();
    await request("POST", `/vacation-requests/${id}/${action}`, { token: maya.token, body: { comment: "Noted" } });
    expect(await list(dana)).toMatchObject({ unreadCount: 1, items: [{ type, request: { id } }] });
    expect((await list(omer)).items).toEqual([]);
  });

  it("sends nothing when the change is refused", async () => {
    const id = await submitted();
    await request("POST", "/vacation-requests", { token: dana.token, body: range(10, 12) });
    await request("POST", `/vacation-requests/${id}/reject`, { token: maya.token, body: {} });
    expect((await list(maya)).items).toHaveLength(1);
    expect((await list(dana)).items).toEqual([]);
  });

  it("returns the latest 20, newest first, and counts all unread", async () => {
    const requestId = await submitted();
    await (await getDataSource()).getRepository(Notification).insert(
      Array.from({ length: 24 }, (_, minute) => ({
        recipientId: maya.id,
        requestId,
        type: "REQUEST_SUBMITTED" as const,
        createdAt: new Date(Date.UTC(2040, 0, 1, 0, minute)),
      })),
    );
    const body = await list(maya);
    expect(body.unreadCount).toBe(25);
    expect(body.items).toHaveLength(20);
    expect(body.items[0].createdAt).toBe("2040-01-01T00:23:00.000Z");
  });

  it("marks the given notifications as read, then all of them", async () => {
    await submitted(10, 12);
    await submitted(20, 22);
    const [first] = (await list(maya)).items;

    expect((await read(maya, { ids: [first.id] })).body).toEqual({ unreadCount: 1 });
    expect((await read(maya, { ids: [] })).body).toEqual({ unreadCount: 1 });
    expect((await read(maya)).body).toEqual({ unreadCount: 0 });
    expect((await list(maya)).items.every((item: { readAt: string | null }) => item.readAt)).toBe(true);
    expect((await list(avi)).unreadCount).toBe(2);
  });

  it("cannot mark someone else's notification as read", async () => {
    await submitted();
    const [theirs] = (await list(maya)).items;
    expect((await read(dana, { ids: [theirs.id] })).status).toBe(200);
    expect((await list(maya)).unreadCount).toBe(1);
  });

  it.each([{ ids: "all" }, { ids: ["1"] }, { ids: null }])("rejects %j", async (body) => {
    await submitted();
    expect((await read(maya, body)).status).toBe(400);
    expect((await list(maya)).unreadCount).toBe(1);
  });

  it("requires a signed-in user", async () => {
    expect((await request("GET", "/notifications")).status).toBe(401);
    expect((await request("POST", "/notifications/read")).status).toBe(401);
  });
});
