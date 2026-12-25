import { In, LessThanOrEqual, MoreThanOrEqual } from "typeorm";
import { getDataSource } from "../db/dataSource";
import { VacationRequest } from "../db/entities/VacationRequest";
import { daysInclusive } from "../domain/dates";
import { AppError } from "../domain/errors";

const MAX_DAYS = 366;

/**
 * Everyone's pending and approved vacations that touch the range.
 * Every colleague can read this, so it carries no reason and no decision comment.
 */
export async function listVacations(from: string, to: string) {
  const days = daysInclusive(from, to);
  if (days < 1 || days > MAX_DAYS) {
    throw new AppError(400, "INVALID_DATES", "Check the calendar range", {
      to: days < 1 ? "The end of the range cannot be before its start" : `Ask for at most ${MAX_DAYS} days`,
    });
  }

  const requests = await (await getDataSource()).getRepository(VacationRequest).find({
    where: { status: In(["PENDING", "APPROVED"]), startDate: LessThanOrEqual(to), endDate: MoreThanOrEqual(from) },
    relations: { requester: true },
    order: { startDate: "ASC", requester: { fullName: "ASC" }, id: "ASC" },
  });

  return {
    items: requests.map(({ id, requester, startDate, endDate, status, version }) => ({
      id,
      requester: { id: requester!.id, fullName: requester!.fullName },
      startDate,
      endDate,
      days: daysInclusive(startDate, endDate),
      status,
      version,
    })),
  };
}
