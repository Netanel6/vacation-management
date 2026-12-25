import { compare, hash } from "bcryptjs";
import { getDataSource } from "../db/dataSource";
import { User } from "../db/entities/User";
import { invalidCredentials, unauthenticated } from "../domain/errors";
import type { Actor } from "../domain/types";
import { issueToken, readToken } from "./tokens";

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const unknownUserHash = hash("no-such-user", 10);

const toActor = ({ id, email, fullName, role }: User): Actor => ({ id, email, fullName, role });

export async function login(email: string, password: string): Promise<{ token: string; user: Actor }> {
  const users = (await getDataSource()).getRepository(User);
  const user = await users.findOne({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, email: true, fullName: true, role: true, passwordHash: true },
  });
  const matches = await compare(password, user?.passwordHash ?? (await unknownUserHash));
  if (!user || !matches) throw invalidCredentials();
  return { token: issueToken(user.id), user: toActor(user) };
}

/** The role is read from the database on every request, not trusted from the token. */
export async function authenticate(token: string): Promise<Actor> {
  const id = readToken(token);
  const user = await (await getDataSource()).getRepository(User).findOneBy({ id });
  if (!user) throw unauthenticated();
  return toActor(user);
}
