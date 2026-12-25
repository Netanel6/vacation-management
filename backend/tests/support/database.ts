import type { DataSource } from "typeorm";
import { User } from "../../src/db/entities/User";
import type { Role } from "../../src/domain/types";
import { issueToken } from "../../src/services/tokens";

/** The suite empties tables, so it refuses to run against anything but a `_test` database. */
export function assertTestDatabase(url = process.env.DATABASE_URL ?? ""): void {
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("Tests require a database whose name ends with _test");
}

export async function resetData(dataSource: DataSource): Promise<void> {
  assertTestDatabase();
  await dataSource.query("TRUNCATE notifications, request_events, vacation_requests, users CASCADE");
}

export function createUser(dataSource: DataSource, name: string, role: Role = "REQUESTER", passwordHash = "unused") {
  return dataSource.getRepository(User).save({ email: `${name}@example.com`, fullName: name, passwordHash, role });
}

export async function signedIn(dataSource: DataSource, name: string, role: Role = "REQUESTER") {
  const { id } = await createUser(dataSource, name, role);
  return { id, token: issueToken(id) };
}
