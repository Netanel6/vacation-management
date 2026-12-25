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

async function stored(owner: User, startDate: string, endDate: string, status: RequestStatus = "APPROVED") {
  const saved = await (await getDataSource()).getRepository(VacationRequest).save({
    requesterId: owner.id,
    startDate,
    endDate,
    status,
    reason: "private reason",
    decisionComment: status === "REJECTED" ? "private comment" : null,
  });
  return saved.id;
}

const calendar = (query: string, token = dana.token) => request("GET", `/calendar${query}`, { token });
const january = "?from=2031-01-01&to=2031-01-31";
const exported = (token: string) => request("GET", "/calendar/export.ics", { token });

describe("team calendar", () => {
  it("refuses a year the database does not have", async () => {
    expect((await calendar("?from=0000-01-01&to=0000-01-02")).status).toBe(400);
  });

  it("shows everyone's pending and approved vacations that touch the range", async () => {
    const before = await stored(dana, "2030-12-28", "2031-01-01");
    const after = await stored(omer, "2031-01-31", "2031-02-03", "PENDING");
    await stored(dana, "2030-12-20", "2030-12-21");
    await stored(dana, "2031-02-01", "2031-02-02");
    await stored(dana, "2031-01-10", "2031-01-11", "REJECTED");
    await stored(omer, "2031-01-10", "2031-01-11", "CANCELLED");

    const response = await calendar(january);
    expect(response.status).toBe(200);
    expect(response.body.items.map((item: { id: string }) => item.id)).toEqual([before, after]);
    expect(response.body.items[0]).toEqual({
      id: before,
      requester: { id: dana.id, fullName: "dana" },
      startDate: "2030-12-28",
      endDate: "2031-01-01",
      days: 5,
      status: "APPROVED",
      version: 1,
    });
    expect(JSON.stringify(response.body)).not.toContain("private");
    expect((await calendar(january, maya.token)).status).toBe(200);
  });

  it.each(["?from=2031-01-01&to=2031-01-01", "?from=2032-01-01&to=2032-12-31"])("accepts %s", async (query) => {
    expect((await calendar(query)).status).toBe(200);
  });

  it.each([
    "",
    "?from=2031-01-01",
    "?from=2031-02-30&to=2031-03-01",
    "?from=2031-01-02&to=2031-01-01",
    "?from=2031-01-01&to=2032-01-02",
  ])("rejects the range %s", async (query) => {
    expect((await calendar(query)).status).toBe(400);
  });

  it("requires a signed-in user", async () => {
    expect((await request("GET", `/calendar${january}`)).status).toBe(401);
  });
});

describe("calendar export", () => {
  beforeEach(async () => {
    await stored(dana, "2031-01-05", "2031-01-07");
    await stored(omer, "2031-01-10", "2031-01-10");
    await stored(dana, "2031-02-01", "2031-02-02", "PENDING");
  });

  it("gives a requester only their own approved leave, without the reason", async () => {
    const { status, headers, body } = await exported(dana.token);
    expect(status).toBe(200);
    expect(headers).toMatchObject({ "Content-Type": "text/calendar; charset=utf-8" });
    expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(body).toContain("SUMMARY:dana - Vacation");
    expect(body).toContain("DTSTART;VALUE=DATE:20310105\r\nDTEND;VALUE=DATE:20310108");
    expect(body).not.toContain("private");
  });

  it("gives a validator the team's approved leave", async () => {
    const { body } = await exported(maya.token);
    expect(body.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(body).toContain("SUMMARY:omer - Vacation");
  });

  it("requires a signed-in user", async () => {
    expect((await request("GET", "/calendar/export.ics")).status).toBe(401);
  });
});
