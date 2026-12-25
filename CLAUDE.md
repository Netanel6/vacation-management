# Vacation Management App

## Source of Truth

Read `docs/home assignment.docx` in full before making technical decisions. It defines all requirements, constraints, evaluation criteria and deliverables. Never modify the original document or omit a requirement.

## Mandatory Stack and Structure

- `frontend/`: Vue 3, Vue Router, Vuex, Axios, shadcn-vue and Tailwind CSS.
- `backend/`: Node.js, Common Event Framework (CEF), PostgreSQL and TypeORM.
- Each directory must have its own `package.json` and be independently installable and runnable.
- No Express.js, Docker or Command pattern. Verify the intended CEF implementation; do not silently substitute another framework.

## AI-SDLC

Use `dev-cycle` from the start as the primary orchestrator. Follow its associated skills, agents, phase dependencies and approval gates: requirements, research, planning, implementation, review, testing, documentation, acceptance and repository preparation.

Maintain requirements traceability, decisions, progress, blockers and actual verification results in the existing agent/context files. Keep this file focused on stable instructions. Do not create a parallel workflow. Obtain approval for the plan before implementation.

## Engineering Principles

- Keep the solution simple, maintainable, secure and testable.
- Enforce authentication, authorization, ownership and all business rules on the backend.
- Prioritize polished responsive UI, accessible interactions and the team calendar.
- Propose and implement at least five genuinely additional features.
- Record genuine AI suggestions that were challenged or corrected; never fabricate evidence.
- Make meaningful Git commits throughout development; never expose secrets.

## Definition of Done

- All mandatory requirements verified, including automated backend tests for every business rule and unauthorized operations.
- Both applications independently installable and runnable; database migrations and demo seeds verified.
- Actual screenshots of every screen, relevant states and both role journeys in `/screenshots`, with a README gallery.
- README covers setup, execution, database, migrations, seeds, tests, architecture, limitations, five additional features and AI usage with a concrete correction example.
- Git repository ready for sharing; no external sharing or email sending without explicit approval. Remind the user to send the required start and finish emails.
- All significant decisions are explainable in the technical interview and live-change exercise.

## Git Workflow

- `dev` is the development branch. Do not commit directly to `main` or `dev`.
- Each block of related requirements from the plan gets its own branch off `dev`, with organized commits, then a pull request into `dev`.
- A pull request from `dev` into `main` is opened only at agreed stop points, after the user's approval.
