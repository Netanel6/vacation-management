# Vacation management

Request time off, approve it, and see on one calendar who is away.

Vue 3, Vue Router, Vuex, Axios, shadcn-vue and Tailwind CSS on the front; Node.js, [Common Event Framework](https://www.npmjs.com/package/commoneventframework) (CEF), PostgreSQL and TypeORM on the back. No Express, no Docker.

- [Setup](#setup) · [Tests](#tests) · [Architecture](#architecture) · [Business rules](#business-rules) · [Five additional features](#five-additional-features) · [AI usage](#how-ai-was-used) · [Limitations](#known-limitations) · [Screenshots](#screenshots)

## Setup

### Requirements

Node.js 22 or later and PostgreSQL 17, running locally. On macOS: `brew install postgresql@17 && brew services start postgresql@17`.

### Database

```bash
createdb vacation_dev
createdb vacation_test
```

### Backend

```bash
cd backend
npm ci
cp .env.example .env   # then set JWT_SECRET: openssl rand -hex 32
npm run db:migrate
npm run db:seed
npm run dev            # http://localhost:8888
```

`DATABASE_URL` in `.env` defaults to `postgres://localhost:5432/vacation_dev`. Add a user and password to it if your PostgreSQL needs them. `npm run db:revert` undoes the last migration.

The seed fills an empty database only, with dates relative to the day it runs. For fresh demo data: `dropdb vacation_dev && createdb vacation_dev`, then migrate and seed again.

### Frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev            # http://localhost:5173
```

The browser calls the API through the frontend's own `/api` proxy. Set `API_TARGET` (see `frontend/.env.example`) if the backend runs elsewhere.

### Demo accounts

Local seed data only. The password of every account is `Demo1234!`.

| Email | Role |
|---|---|
| maya@example.com | Validator |
| dana@example.com | Requester |
| omer@example.com | Requester |
| noa@example.com | Requester |
| tamar@example.com | Requester |

## Tests

```bash
cd backend && npm run typecheck && npm test    # needs vacation_test, which the suite wipes
cd frontend && npm run typecheck && npm test
```

- **Backend:** integration tests call the exported CEF handler against a real PostgreSQL, so routing, authentication, parsing, business rules and database constraints are tested together. Every business rule has allowed, refused and unauthorized cases, including concurrent requests.
- **Frontend:** unit and component tests for dates, the route guard, stores, forms and the calendar layout.

The backend suite needs no `.env`. It uses `postgres://localhost:5432/vacation_test` unless `TEST_DATABASE_URL` says otherwise.

To retake the screenshots (needs Google Chrome, a running app and a freshly seeded database, because it changes data):

```bash
cd frontend && npm run screenshots    # BASE_URL overrides http://localhost:5173
```

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    V[Vue views] --> X[Vuex modules] --> AX[Axios client]
  end
  AX -->|/api, same origin| P[Vite proxy]
  P --> E
  subgraph Backend
    E[index.ts: build event, route, authenticate, map errors]
    Y[root.yaml] -. routes .-> E
    E --> H[Input parser + handler]
    H --> S[Service: rules and transactions]
    S --> T[TypeORM]
  end
  T --> DB[(PostgreSQL)]
```

`backend/src`: `handlers/` (no rules) → `services/` (transactions, no HTTP) → `domain/` (pure rules, imports nothing) and `db/` (entities, migrations, seed). `root.yaml` is both the route table and the API description.

`frontend/src`: `api/` (one Axios client with interceptors), `store/`, `router/`, `views/`, `components/` (`ui/` is shadcn-vue), `lib/`.

### Using Common Event Framework

`src/index.ts` turns every event into a `CommonEvent`, looks the route up in `root.yaml`, authenticates, runs the input parser and the handler, and maps errors to one envelope. The same handler serves the local server and a Lambda event. Things found while reading CEF, and what was done:

- Its built-in diagnostic routes have no authentication, so they return 404. Only its API page, `/doc`, is served, and not in production.
- Its preflight allows `*` headers, which does not cover `Authorization`, so the browser never calls the backend cross-origin.
- Its local server can throw outside the handler and stop the process, so `--local` mode installs process-level handlers.
- It bundles with an esbuild that ignores decorator metadata, so every TypeORM column declares its type.

### Technical decisions

| Decision | Instead of | Why |
|---|---|---|
| Authentication in the entry point, with only login and health public | Opt-in per handler | A forgotten check fails closed |
| Overlap: lock the user's row, query, and keep an exclusion constraint | A query alone | A query alone has a race; the constraint alone gives a poor message |
| Dates are `YYYY-MM-DD` strings and PostgreSQL `date` | JS `Date` | A vacation day has no time zone |
| "Today" from an injected clock in `APP_TIME_ZONE` | Server time | Right near midnight, and testable |
| Decisions carry the version the validator saw; a mismatch is 409 | Last write wins | The owner may edit while the validator decides |
| Cancel sets `CANCELLED` | Delete the row | Keeps the history |
| Bearer token in `localStorage`, 8 hours | httpOnly cookie | Simple with an Axios interceptor; see limitations |
| Services use TypeORM repositories directly | A repository layer | One database, tested against the real one |

### API

Errors are `{ "error": { "code", "message", "fields"? } }`. All routes except login and health need a Bearer token. The request and response shapes are in [`backend/src/root.yaml`](backend/src/root.yaml).

| Route | Who |
|---|---|
| `POST /auth/login`, `GET /health` | Anyone |
| `GET /auth/me`, `GET /calendar`, `GET /calendar/export.ics`, `GET /notifications`, `POST /notifications/read` | Signed in |
| `GET /vacation-requests/mine`, `POST /vacation-requests` | Requester |
| `PUT /vacation-requests/:id`, `POST /vacation-requests/:id/cancel` | The owner |
| `GET /vacation-requests/:id` | The owner or a validator |
| `GET /vacation-requests`, `GET /users`, `POST /vacation-requests/:id/approve`, `.../reject` | Validator |

## Business rules

All are enforced by the backend.

- The end is on or after the start. One day is allowed. Days are calendar days, inclusive.
- A start in the past is refused; today is allowed.
- A request is at most 366 days and starts at most two years ahead.
- A user's pending and approved requests cannot overlap. Rejected and cancelled ones do not count.
- Only the owner can edit or cancel, and only while pending. Editing follows the rules of creating.
- Only a validator decides, only while pending, and decisions are final. A rejection needs a comment.
- Validators do not submit requests.
- The team calendar never shows reasons or decision comments.

## Five additional features

| Feature | Why | How to try |
|---|---|---|
| **1. Export to calendar (`.ics`)** | Approved leave should appear in the calendar people actually use. A requester gets their own, a validator the team's; the reason is left out | Sign in as Dana, My requests, *Export .ics*, open the file |
| **2. Team coverage insight** | Before asking or approving, see who else is away and the busiest day | As Maya, open a pending request; or choose dates in the request form |
| **3. Activity timeline** | Answers "who changed this, and when", including old and new dates of an edit | Open any request; edit a pending one and look again |
| **4. In-app notifications** | Requesters learn of decisions, validators of new requests. Refreshed every 30 seconds while the tab is visible | Submit as Dana in one browser, watch Maya's bell in another |
| **5. Request from the calendar** | Choose dates while looking at who is away | As a requester on the calendar, click a free day, drag across several, or use arrows with Shift and Enter |

## How AI was used

The project was built with Claude Code, in phases: requirements, research (including reading the CEF source), plan, design, implementation in vertical slices, review and testing. I approved the plan before implementation and each merge. For the review phase, two separate AI agents that had not written the code looked for defects: one read the code, one used the application in a browser.

Where AI output was challenged or corrected:

1. **A proposed feature was rejected.** The AI proposed a leave balance (an allowance per user and a warning when exceeding it). I replaced it with the `.ics` export because of the risks I saw in it.
2. **A plan claimed more safety than it gave.** The AI planned that an entry point that never rejects would protect the local server. Running a bare CEF server showed that it can throw before the handler is called, which stops the process. Process-level handlers were added.
3. **Passing checks hid a broken seed.** While fixing seed timestamps, the AI filtered notifications by a type that does not exist. Type check and tests passed and the change was committed, because a shortened command output hid the failure. Counting the seeded rows showed none. A follow-up commit fixed it.
4. **The first implementation had no upper bound on dates.** An independent AI review found that a request ending in the year 9999 was accepted and would hang the validator's screen. The limit is now a rule with tests.

## Known limitations

- Sign-in attempts are not rate limited, and there is no refresh token.
- The token is in `localStorage`, so a script injected into the page could read it.
- The local server is CEF's development server. The production target of CEF is Lambda, which was not deployed or tested.
- `npm audit` reports vulnerabilities in dependencies of CEF (`backend/`) and of the Vue test utilities (`frontend/`). The forced fixes are breaking or downgrade the framework, so they were not applied.
- The business time zone is set in two places: `APP_TIME_ZONE` in the backend and `frontend/src/lib/dates.ts`.
- A calendar left open past midnight keeps yesterday as "today" until reloaded.
- Some buttons are 32 to 36 px high: above the WCAG 2.2 AA minimum, below common touch guidance.
- Not tested on a real touch device or with a screen reader.
- Out of scope: registration, user management, half days, public holidays, leave types, email, several teams, dark mode.

## Screenshots

Captured from the running application with seeded data, at 1440×900 and, for phones, 390×844.

### Sign-in page

![Sign-in page](screenshots/01-login.png)

### Wrong email or password

![Wrong email or password](screenshots/02-login-error.png)

### Requester: my requests

![Requester: my requests](screenshots/03-my-requests.png)

### Requester: no requests yet (empty answer simulated)

![Requester: no requests yet (empty answer simulated)](screenshots/04-my-requests-empty.png)

### New request form

![New request form](screenshots/05-new-request.png)

### Date picker, past days disabled

![Date picker, past days disabled](screenshots/06-date-picker.png)

### Overlap refused by the server, input kept

![Overlap refused by the server, input kept](screenshots/07-validation-error-overlap.png)

### Details of a pending request

![Details of a pending request](screenshots/08-request-pending.png)

### Details of an approved request

![Details of an approved request](screenshots/09-request-approved.png)

### Rejected request with the validator's comment

![Rejected request with the validator's comment](screenshots/10-request-rejected.png)

### Editing a pending request

![Editing a pending request](screenshots/11-edit-request.png)

### Cancel confirmation

![Cancel confirmation](screenshots/12-cancel-confirm.png)

### Team calendar, month

![Team calendar, month](screenshots/13-calendar-month.png)

### Team calendar, week

![Team calendar, week](screenshots/14-calendar-week.png)

### Vacation details for a requester: no decision controls

![Vacation details for a requester: no decision controls](screenshots/15-calendar-details-requester.png)

### Deciding from the calendar

![Deciding from the calendar](screenshots/16-calendar-decision-validator.png)

### Validator: all requests

![Validator: all requests](screenshots/17-all-requests.png)

### Filtered by status and person

![Filtered by status and person](screenshots/18-filters.png)

### Second page

![Second page](screenshots/19-pagination.png)

### No results for the filters

![No results for the filters](screenshots/20-filters-empty.png)

### Request approved

![Request approved](screenshots/21-approve.png)

### Rejection needs a comment

![Rejection needs a comment](screenshots/22-reject-comment-required.png)

### Load error with retry (server error simulated)

![Load error with retry (server error simulated)](screenshots/23-load-error.png)

### Export approved leave (feature 1)

![Export approved leave (feature 1)](screenshots/24-export-ics.png)

### Who else is away (feature 2)

![Who else is away (feature 2)](screenshots/25-coverage.png)

### Request history (feature 3)

![Request history (feature 3)](screenshots/26-timeline.png)

### Notifications (feature 4)

![Notifications (feature 4)](screenshots/27-notifications.png)

### Choosing days on the calendar (feature 5)

![Choosing days on the calendar (feature 5)](screenshots/28-calendar-select.png)

### Phone: my requests

![Phone: my requests](screenshots/29-mobile-requests.png)

### Phone: team calendar

![Phone: team calendar](screenshots/30-mobile-calendar.png)

### Unknown address

![Unknown address](screenshots/31-not-found.png)

### A crowded day

![A crowded day](screenshots/32-calendar-more.png)
