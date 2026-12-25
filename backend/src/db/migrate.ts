import "reflect-metadata";
import { loadEnv } from "commoneventframework";
import { createDataSource } from "./dataSource";

/** `npm run db:migrate` applies pending migrations; `npm run db:revert` undoes the last one. */
async function main() {
  await loadEnv();
  const dataSource = await createDataSource().initialize();
  try {
    if (process.argv.includes("--revert")) {
      await dataSource.undoLastMigration();
      console.log("Reverted the last migration");
    } else {
      const applied = await dataSource.runMigrations();
      console.log(applied.length ? `Applied: ${applied.map((m) => m.name).join(", ")}` : "Already up to date");
    }
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
