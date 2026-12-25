# Vacation management

Request time off, approve it, and see on one calendar who is away.

**Work in progress.** The backend is complete. In the frontend, a requester can submit, view, edit, cancel and export their requests; the validator screens and the team calendar come next.

## Requirements

Node.js 22 or later and PostgreSQL 17, running locally. No Docker.

## Database

```bash
createdb vacation_dev
createdb vacation_test
```

## Backend

```bash
cd backend
npm ci
cp .env.example .env   # then set JWT_SECRET: openssl rand -hex 32
npm run db:migrate
npm run db:seed
npm run dev            # http://localhost:8888
```

## Frontend

In a second terminal:

```bash
cd frontend
npm ci
npm run dev            # http://localhost:5173
```

The frontend calls the API through its own `/api` proxy. Set `API_TARGET` if the backend runs elsewhere.

## Demo accounts

Local seed data only. The password of every account is `Demo1234!`.

| Email | Role |
|---|---|
| maya@example.com | Validator |
| dana@example.com | Requester |
| omer@example.com | Requester |
| noa@example.com | Requester |

## Tests

```bash
cd backend && npm test    # needs the vacation_test database, which the suite wipes
cd frontend && npm test
```

## Known limitations

- Sign-in attempts are not rate limited.
- The token is kept in `localStorage`, so a script injected into the page could read it.
- `npm audit` in `backend/` reports vulnerabilities in dependencies of the required Common Event Framework. The suggested forced fix downgrades the framework, so they are left as they are.
