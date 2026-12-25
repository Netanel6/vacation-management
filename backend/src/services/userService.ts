import { getDataSource } from "../db/dataSource";
import { User } from "../db/entities/User";
import type { Actor } from "../domain/types";
import { requireRole } from "../domain/vacationRules";

/** The people a validator can filter requests by. */
export async function listRequesters(actor: Actor) {
  requireRole(actor, "VALIDATOR");
  const users = await (await getDataSource()).getRepository(User).find({
    where: { role: "REQUESTER" },
    order: { fullName: "ASC", id: "ASC" },
  });
  return { items: users.map(({ id, fullName }) => ({ id, fullName })) };
}
