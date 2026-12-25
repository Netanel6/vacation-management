import { getDataSource } from "../db/dataSource";
import { errorResponse } from "../http/errorResponse";

export async function getHealth() {
  try {
    const dataSource = await getDataSource();
    await dataSource.query("SELECT 1");
    return { status: "ok" };
  } catch (error) {
    console.error("health check failed", error);
    return errorResponse(503, "DATABASE_UNAVAILABLE", "The database is unavailable");
  }
}
