import "reflect-metadata";
import { hash } from "bcryptjs";
import { loadEnv } from "commoneventframework";
import { addDays, todayIn } from "../domain/dates";
import { notifyRequester, notifyValidators } from "../services/notificationService";
import type { RequestStatus, Role } from "../domain/types";
import { createDataSource } from "./dataSource";
import { RequestEvent } from "./entities/RequestEvent";
import { User } from "./entities/User";
import { VacationRequest } from "./entities/VacationRequest";

/** Local demo accounts only. Documented in the README so the application can be tried. */
export const DEMO_PASSWORD = "Demo1234!";

const USERS: { email: string; fullName: string; role: Role }[] = [
  { email: "maya@example.com", fullName: "Maya Ben-David", role: "VALIDATOR" },
  { email: "dana@example.com", fullName: "Dana Levi", role: "REQUESTER" },
  { email: "omer@example.com", fullName: "Omer Katz", role: "REQUESTER" },
  { email: "noa@example.com", fullName: "Noa Cohen", role: "REQUESTER" },
];

// [requester email, days from today, length in days, status, reason]. Relative dates keep the demo current.
const REQUESTS: [string, number, number, RequestStatus, string | null][] = [
  ["dana@example.com", 10, 5, "PENDING", "Family trip"],
  ["dana@example.com", 30, 1, "APPROVED", null],
  ["dana@example.com", 45, 3, "REJECTED", "Friend's wedding abroad"],
  ["dana@example.com", -40, 4, "APPROVED", "Winter break"],
  ["dana@example.com", 60, 2, "CANCELLED", null],
  ["omer@example.com", 11, 3, "APPROVED", "Moving apartment"],
  ["omer@example.com", 25, 7, "PENDING", "חופשה משפחתית"],
  ["omer@example.com", -15, 2, "APPROVED", null],
  ["omer@example.com", 70, 4, "PENDING", null],
  ["noa@example.com", 12, 2, "APPROVED", null],
  ["noa@example.com", 20, 1, "PENDING", "Exam"],
  ["noa@example.com", 33, 5, "PENDING", null],
  ["noa@example.com", -60, 6, "APPROVED", "Trip"],
];

async function main() {
  await loadEnv();
  if (process.env.NODE_ENV === "production") throw new Error("The demo seed must not run in production");

  const dataSource = await createDataSource().initialize();
  try {
    await dataSource.transaction(async (manager) => {
      if (await manager.count(User)) {
        console.log("The database already has users; nothing was seeded");
        return;
      }
      const passwordHash = await hash(DEMO_PASSWORD, 10);
      const users = await manager.save(User, USERS.map((user) => ({ ...user, passwordHash })));
      const byEmail = new Map(users.map((user) => [user.email, user]));
      const validator = byEmail.get("maya@example.com")!;
      const today = todayIn(process.env.APP_TIME_ZONE ?? "Asia/Jerusalem");

      for (const [email, offset, days, status, reason] of REQUESTS) {
        const requester = byEmail.get(email)!;
        const startDate = addDays(today, offset);
        const decided = status === "APPROVED" || status === "REJECTED";
        const request = await manager.save(VacationRequest, {
          requesterId: requester.id,
          startDate,
          endDate: addDays(startDate, days - 1),
          reason,
          status,
          decisionComment: status === "REJECTED" ? "Too close to the release week" : null,
          decidedById: decided ? validator.id : null,
          decidedAt: decided ? new Date() : null,
        });
        await manager.save(RequestEvent, { requestId: request.id, actorId: requester.id, type: "SUBMITTED" });
        if (status === "PENDING") await notifyValidators(manager, request.id);
        if (status === "APPROVED" || status === "REJECTED") await notifyRequester(manager, requester.id, request.id, status);
        if (status !== "PENDING") {
          await manager.save(RequestEvent, {
            requestId: request.id,
            actorId: decided ? validator.id : requester.id,
            type: status,
          });
        }
      }
      console.log(`Seeded ${users.length} users and ${REQUESTS.length} requests`);
    });
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
