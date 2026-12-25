import { DataSource } from "typeorm";
import { Notification } from "./entities/Notification";
import { RequestEvent } from "./entities/RequestEvent";
import { User } from "./entities/User";
import { VacationRequest } from "./entities/VacationRequest";
import { InitialSchema1766600000000 } from "./migrations/1766600000000-InitialSchema";

export function createDataSource(url = process.env.DATABASE_URL): DataSource {
  return new DataSource({
    type: "postgres",
    url,
    entities: [User, VacationRequest, RequestEvent, Notification],
    // Listed by import, not by file glob, so they survive bundling.
    migrations: [InitialSchema1766600000000],
    uuidExtension: "pgcrypto",
    synchronize: false,
  });
}

let connection: Promise<DataSource> | undefined;

/** One connection pool per process (or warm Lambda). Created on first use, after the environment is loaded. */
export function getDataSource(): Promise<DataSource> {
  connection ??= createDataSource()
    .initialize()
    .catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  return connection;
}

export async function closeDataSource(): Promise<void> {
  const current = connection;
  connection = undefined;
  if (current) await (await current).destroy();
}
