import { DataSource } from "typeorm";

let connection: Promise<DataSource> | undefined;

/** One connection pool per process (or warm Lambda). Created on first use, after the environment is loaded. */
export function getDataSource(): Promise<DataSource> {
  connection ??= new DataSource({
    type: "postgres",
    url: process.env.DATABASE_URL,
    entities: [],
    synchronize: false,
  })
    .initialize()
    .catch((error: unknown) => {
      connection = undefined;
      throw error;
    });
  return connection;
}
