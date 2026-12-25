import "reflect-metadata";
import { hash } from "bcryptjs";
import { loadEnv } from "commoneventframework";
import { addDays, todayIn } from "../domain/dates";
import { notifyRequester, notifyValidators } from "../services/notificationService";
import type { RequestStatus, Role } from "../domain/types";
import { createDataSource } from "./dataSource";
import { Notification } from "./entities/Notification";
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
  { email: "tamar@example.com", fullName: "Tamar Mizrahi", role: "REQUESTER" },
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
  // Four people are away twelve days from now, so the calendar has a day that overflows.
  ["tamar@example.com", 12, 2, "APPROVED", null],
  ["tamar@example.com", 40, 3, "PENDING", "Conference"],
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

      // Everything is saved in one transaction, where the database clock stands still. Histories and
      // "newest first" need distinct times, so each row gets its own.
      const now = Date.now();
      const day = 86_400_000;

      for (const [index, [email, offset, days, status, reason]] of REQUESTS.entries()) {
        const submittedAt = new Date(now - (offset < 0 ? 14 - offset : REQUESTS.length - index + 1) * day);
        const closedAt = new Date(submittedAt.getTime() + 3_600_000);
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
          decidedAt: decided ? closedAt : null,
          createdAt: submittedAt,
          updatedAt: status === "PENDING" ? submittedAt : closedAt,
        });
        await manager.save(RequestEvent, { requestId: request.id, actorId: requester.id, type: "SUBMITTED", createdAt: submittedAt });
        if (status === "PENDING") await notifyValidators(manager, request.id);
        if (status === "APPROVED" || status === "REJECTED") await notifyRequester(manager, requester.id, request.id, status);
        if (status !== "PENDING") {
          await manager.save(RequestEvent, {
            requestId: request.id,
            actorId: decided ? validator.id : requester.id,
            type: status,
            createdAt: closedAt,
          });
        }
        await manager.update(Notification, { requestId: request.id, type: "SUBMITTED" }, { createdAt: submittedAt });
        if (decided) await manager.update(Notification, { requestId: request.id, type: status }, { createdAt: closedAt });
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
