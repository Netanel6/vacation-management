import "reflect-metadata";
import { createDataSource } from "../../src/db/dataSource";
import { assertTestDatabase } from "./database";

/** Builds the test schema from the migrations, once per run. */
export default async function setup() {
  assertTestDatabase();
  const dataSource = await createDataSource().initialize();
  await dataSource.query("DROP SCHEMA public CASCADE");
  await dataSource.query("CREATE SCHEMA public");
  await dataSource.runMigrations();
  await dataSource.destroy();
}
