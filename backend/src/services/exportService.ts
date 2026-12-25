import { getDataSource } from "../db/dataSource";
import { VacationRequest } from "../db/entities/VacationRequest";
import { toIcs } from "../domain/ics";
import type { Actor } from "../domain/types";

/** Approved leave as a calendar file: a validator gets the team's, a requester only their own. */
export async function exportApproved(actor: Actor): Promise<string> {
  const requests = await (await getDataSource()).getRepository(VacationRequest).find({
    where: { status: "APPROVED", ...(actor.role !== "VALIDATOR" && { requesterId: actor.id }) },
    relations: { requester: true },
    order: { startDate: "ASC", id: "ASC" },
  });

  return toIcs(
    requests.map((request) => ({
      uid: `${request.id}@vacation-management`,
      summary: `${request.requester!.fullName} - Vacation`,
      startDate: request.startDate,
      endDate: request.endDate,
      stamp: request.updatedAt,
    })),
  );
}
