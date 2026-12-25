import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { closeDataSource, getDataSource } from "../../src/db/dataSource";
import { VacationRequest } from "../../src/db/entities/VacationRequest";
import type { RequestStatus } from "../../src/domain/types";
import { createUser, resetData } from "../support/database";

describe("database guarantees", () => {
  let userId: string;

  beforeAll(async () => void (await getDataSource()));
  afterAll(closeDataSource);
  beforeEach(async () => {
    const dataSource = await getDataSource();
    await resetData(dataSource);
    userId = (await createUser(dataSource, "dana")).id;
  });

  async function insert(startDate: string, endDate: string, status: RequestStatus = "PENDING", requesterId = userId) {
    const dataSource = await getDataSource();
    return dataSource.getRepository(VacationRequest).save({ requesterId, startDate, endDate, status });
  }

  it("stores dates as plain strings", async () => {
    const { id } = await insert("2030-01-10", "2030-01-12");
    const saved = await (await getDataSource()).getRepository(VacationRequest).findOneByOrFail({ id });
    expect([saved.startDate, saved.endDate, saved.version]).toEqual(["2030-01-10", "2030-01-12", 1]);
  });

  it("rejects an end date before the start date", async () => {
    await expect(insert("2030-01-12", "2030-01-10")).rejects.toThrow(/vacation_dates_ordered/);
  });

  it("rejects a rejection without a comment", async () => {
    await expect(insert("2030-01-10", "2030-01-12", "REJECTED")).rejects.toThrow(/vacation_rejection_explained/);
  });

  it.each(["PENDING", "APPROVED"] as const)("blocks a range touching a %s one", async (status) => {
    await insert("2030-01-10", "2030-01-12", status);
    await expect(insert("2030-01-12", "2030-01-14")).rejects.toThrow(/vacation_no_overlap/);
  });

  it("allows adjacent ranges, cancelled ranges and other users", async () => {
    await insert("2030-01-10", "2030-01-12");
    await insert("2030-01-13", "2030-01-14");
    await insert("2030-02-01", "2030-02-03", "CANCELLED");
    await insert("2030-02-01", "2030-02-03");
    const other = await createUser(await getDataSource(), "omer");
    await expect(insert("2030-01-10", "2030-01-12", "PENDING", other.id)).resolves.toBeDefined();
  });
});
