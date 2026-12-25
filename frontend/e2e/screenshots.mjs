// Captures the screenshots in /screenshots from the running application.
// It creates, edits and decides requests, so run it against a freshly seeded, disposable database.
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:5173";
const OUT = fileURLToPath(new URL("../../screenshots/", import.meta.url));
const PASSWORD = "Demo1234!"; // the local demo accounts created by `npm run db:seed`
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** `YYYY-MM-DD`, a number of days from today in the business time zone. */
function day(offset) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

const browser = await chromium.launch({ channel: "chrome" });
await mkdir(OUT, { recursive: true });
const problems = [];

async function open(viewport = DESKTOP) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce", hasTouch: viewport === PHONE });
  const page = await context.newPage();
  page.on("pageerror", (error) => problems.push(error.message));
  return page;
}

async function signIn(email, viewport) {
  const page = await open(viewport);
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"));
  return page;
}

async function visit(page, path) {
  await page.goto(`${BASE}${path}`);
  await page.waitForLoadState("networkidle");
}

async function shot(page, name) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}${name}.png` });
  console.log(name);
}

const dialog = (page) => page.getByRole("dialog").last();
const row = (page, text) => page.locator("main li button").filter({ hasText: text }).first();
const openRow = async (page, text) => {
  await row(page, text).click();
  await dialog(page).getByText("History").waitFor();
};

async function pick(page, date) {
  const cell = page.locator(`[data-slot=range-calendar-trigger][data-value="${date}"]:not([data-outside-view])`);
  // The calendar opens with an animation; count its cells only once they are there.
  await page.locator("[data-slot=range-calendar-trigger]").first().waitFor();
  while (!(await cell.count())) await page.locator("[data-slot=range-calendar-next-button]").click();
  await cell.click();
}

async function chooseDates(page, from, to) {
  await dialog(page).getByRole("button", { name: /^Start date/ }).click();
  await pick(page, from);
  await pick(page, to);
}

// Signing in
const anonymous = await open();
await visit(anonymous, "/login");
await shot(anonymous, "01-login");
await anonymous.getByLabel("Email").fill("dana@example.com");
await anonymous.getByLabel("Password", { exact: true }).fill("wrong-password");
await anonymous.getByRole("button", { name: "Sign in" }).click();
await anonymous.getByRole("alert").waitFor();
await shot(anonymous, "02-login-error");

// Requester
const dana = await signIn("dana@example.com");
await visit(dana, "/requests");
await shot(dana, "03-my-requests");

// Every seeded account has requests, so the empty answer is supplied here.
await dana.route("**/api/vacation-requests/mine*", (route) => route.fulfill({ json: { items: [], page: 1, pageSize: 10, total: 0 } }));
await visit(dana, "/requests");
await shot(dana, "04-my-requests-empty");
await dana.unroute("**/api/vacation-requests/mine*");

await visit(dana, "/requests");
await dana.getByRole("button", { name: "New request" }).click();
await shot(dana, "05-new-request");
await dialog(dana).getByRole("button", { name: /^Start date/ }).click();
await shot(dana, "06-date-picker");
await pick(dana, day(10));
await pick(dana, day(11));
await dana.getByRole("button", { name: "Submit request" }).click();
await dialog(dana).getByRole("alert").first().waitFor();
await shot(dana, "07-validation-error-overlap");

await chooseDates(dana, day(90), day(92));
await dialog(dana).getByLabel("Reason (optional)").fill("Spring trip");
await dana.getByRole("button", { name: "Submit request" }).click();
await row(dana, "Spring trip").waitFor();
await visit(dana, "/requests");
await openRow(dana, "Spring trip");
await shot(dana, "08-request-pending");

await dana.getByRole("button", { name: "Edit" }).click();
await chooseDates(dana, day(90), day(94));
await shot(dana, "11-edit-request");
await dana.getByRole("button", { name: "Save changes" }).click();
await dialog(dana).getByText("Edited").waitFor();
await dana.getByRole("button", { name: "Cancel request" }).click();
await shot(dana, "12-cancel-confirm");
await dana.getByRole("button", { name: "Keep request" }).click();

await visit(dana, "/requests?status=APPROVED");
await openRow(dana, "1 day");
await shot(dana, "09-request-approved");
await visit(dana, "/requests?status=REJECTED");
await openRow(dana, "wedding");
await shot(dana, "10-request-rejected");

await visit(dana, "/requests");
const download = dana.waitForEvent("download");
await dana.getByRole("button", { name: "Export .ics" }).click();
await download;
await dana.getByText("Calendar file downloaded").waitFor();
await shot(dana, "24-export-ics");

await visit(dana, `/calendar?date=${day(12)}`);
await shot(dana, "13-calendar-month");
await visit(dana, `/calendar?view=week&date=${day(12)}`);
await shot(dana, "14-calendar-week");
await visit(dana, `/calendar?date=${day(12)}`);
await dana.getByRole("button", { name: /^Omer Katz, .*approved$/ }).first().click();
await shot(dana, "15-calendar-details-requester");
await dana.keyboard.press("Escape");

// Drag across three free days and capture while the button is still down.
await visit(dana, `/calendar?date=${day(12)}`);
const centre = async (date) => {
  const box = await dana.locator(`[data-date="${date}"]`).boundingBox();
  return [box.x + box.width / 2, box.y + box.height - 20];
};
const free = [0, 1, 2, 3, 4, 5, 6].map((extra) => day(17 + extra));
await dana.mouse.move(...(await centre(free[0])));
await dana.mouse.down();
await dana.mouse.move(...(await centre(free[2])), { steps: 8 });
await shot(dana, "28-calendar-select");
await dana.mouse.up();

await visit(dana, "/no-such-page");
await shot(dana, "31-not-found");

// Validator
const maya = await signIn("maya@example.com");
await visit(maya, "/admin/requests");
await shot(maya, "17-all-requests");
await visit(maya, "/admin/requests?page=2");
await shot(maya, "19-pagination");

await visit(maya, "/admin/requests?status=PENDING");
await maya.getByRole("button", { name: /^Filter by person/ }).click();
await maya.getByRole("menuitemradio", { name: "Noa Cohen" }).click();
await shot(maya, "18-filters");
await maya.getByRole("button", { name: "Cancelled", exact: true }).click();
await maya.getByText("No requests match these filters").waitFor();
await shot(maya, "20-filters-empty");

await maya.route("**/api/vacation-requests?*", (route) =>
  route.fulfill({ status: 500, json: { error: { code: "INTERNAL_ERROR", message: "Something went wrong" } } }),
);
await visit(maya, "/admin/requests");
await shot(maya, "23-load-error");
await maya.unroute("**/api/vacation-requests?*");

await visit(maya, "/admin/requests?status=PENDING");
await openRow(maya, "Family trip");
await dialog(maya).getByText("Busiest day").waitFor();
await shot(maya, "25-coverage");
await dialog(maya).getByRole("button", { name: "Approve" }).click();
await maya.getByText("Request approved").waitFor();
await dialog(maya).getByText("Approved by").waitFor();
await shot(maya, "21-approve");

await visit(maya, "/admin/requests?status=PENDING");
await openRow(maya, "Exam");
await dialog(maya).getByRole("button", { name: "Reject" }).click();
await maya.getByRole("button", { name: "Reject request" }).click();
await shot(maya, "22-reject-comment-required");

await visit(maya, `/calendar?date=${day(12)}`);
await maya.getByRole("button", { name: /^Noa Cohen, .*pending$/ }).first().click();
await dialog(maya).getByText("Also away").waitFor();
await shot(maya, "16-calendar-decision-validator");
await maya.keyboard.press("Escape");
await maya.getByRole("button", { name: /more on/ }).first().click();
await shot(maya, "32-calendar-more");
await maya.keyboard.press("Escape");

await visit(maya, "/admin/requests");
await maya.getByRole("button", { name: /^Notifications/ }).first().click();
await shot(maya, "27-notifications");

// The history of a request that was submitted, edited and then approved.
const pending = await signIn("maya@example.com");
await visit(pending, "/admin/requests?status=PENDING");
await openRow(pending, "Spring trip");
await dialog(pending).getByRole("button", { name: "Approve" }).click();
await dialog(pending).getByText("Approved by").waitFor();
await visit(dana, "/requests");
await openRow(dana, "Spring trip");
await dialog(dana).getByText("History").scrollIntoViewIfNeeded();
await shot(dana, "26-timeline");

// Phone
const phone = await signIn("dana@example.com", PHONE);
await visit(phone, "/requests");
await shot(phone, "29-mobile-requests");
await visit(phone, `/calendar?date=${day(12)}`);
await phone.getByRole("button", { name: /away$/ }).filter({ hasText: new RegExp(`^${Number(day(12).slice(8))}$`) }).first().click();
await shot(phone, "30-mobile-calendar");

await browser.close();
if (problems.length) {
  console.error(problems);
  process.exit(1);
}
