# My Garage

Personal app to track repairs, replacements and upgrades for my vehicles
(car, scooter, motorcycle). Learning project — keep it simple.

## Structure

- `api/` — Express REST API, TypeScript, tests with node:test + supertest.
- `web/` — Next.js frontend, runs on port 3001.
- `shared/` — Zod schemas and types used by both apps, imported as `@my-garage/shared`. No build step.
- The three folders are npm workspaces: one `package-lock.json` and one `node_modules`, at the root.
- Every field is described once, in a Zod schema in shared/. Types come from the schemas (z.infer); don't write them by hand.
- The API has three layers: `api/routes/` (HTTP only) -> `api/services/` (business rules) -> `api/db/store.ts` (database).
- The API validates request bodies with the shared schemas (api/validation.ts, called by the services).
- Data lives in PostgreSQL 18 (Docker, compose.yaml), accessed through Prisma 7.
- Schema: api/prisma/schema.prisma. The generated client in api/generated/ is not committed.

## Domain

- Vehicle: id, type (car | scooter | motorcycle), name, model, make, year, mileage
- Task: id, vehicleId, title, category (repair | replace | upgrade | maintenance),
  status (planned | in_progress | done), priority (low | medium | high),
  estimatedCost, actualCost, completedAt, mileageAtCompletion, notes
- Task belongs to a vehicle. Usual flow is planned -> in_progress -> done, but it is not enforced.
  A done task IS the service history - no separate history entity.

## Business rules

- A task with status done must have completedAt and mileageAtCompletion, on POST and on PATCH.
  If either is missing after the change, return 400. The server never fills them in.
- Vehicle mileage can't decrease: PATCH /vehicles/:id with a lower mileage returns 400.
- When a task is saved as done with mileageAtCompletion above the vehicle's mileage,
  raise the vehicle's mileage to that value. A lower value is allowed (past records).
- GET /vehicles/:id/summary returns { spent, planned }: spent is the sum of actualCost
  of done tasks, planned is the sum of estimatedCost of tasks that are not done.
  Missing costs count as 0.

## Web app

- Next.js app in web/ (App Router, TypeScript in strict mode, CSS Modules), dev server on port 3001.
- Types for Vehicle, Task and the summary come from `shared/schemas.ts`. `web/lib/types.ts` only re-exports them.
- Import only types from `@my-garage/shared` in web/ (a normal import sends Zod to the browser). The lists for
  selects come from `@my-garage/shared/options`.
- Pages and their data loading live next to the route: `app/<route>/_components/`
  (e.g. app/vehicles/[id]/\_components/VehicleView.tsx).
- Reusable components live in web/components, grouped by feature: garage/, vehicle/, tasks/, shared/.
  A feature folder may import from components/shared/, but not from another feature.
- Form fields shared by the add and edit forms live in one component (e.g. tasks/TaskFields).
- Components and pages import with the @/ alias (e.g. @/lib/api). Files in lib/ import each
  other with relative paths and the .ts extension, because node:test runs them directly.
- The web app calls the API only through a Next.js rewrite: `/api/*` -> `http://localhost:3000/*`.
- Garage page (/): list of vehicles and a form to add one.
- Vehicle page (/vehicles/[id]): vehicle details, spent/planned summary, and tasks
  in three columns: Planned, In progress, Done. A form to add a task, and buttons
  to move a task to another status.
- API errors ({ error }) are shown to the user.
- Tests: pure helpers (grouping tasks by status, formatting money) with node:test.
  The UI is checked by hand.

## Current version: knowm limitations

In scope:

- Future dates: completedAt later than tomorrow (server time, UTC) returns 400, on POST and PATCH
  when completedAt is sent. Error text: "completedAt can not be in the future".
- Mileage correction: a separate, explicit action that can lower a vehicle's mileage. The plan proposes how.
- It can't go below the highest mileageAtCompletion among the vehicle's done tasks;
  then it returns 400, and the error text names that value.
- The normal PATCH doesn't change: it still can't lower the mileage.
- The correction is checked under the same vehicle lock as the other rules.
- Web: a "Correct mileage" button with a small form on the vehicle page; API errors are shown as elsewhere.
- README: remove the two fixed limitations from "Known limitations"; the third one stays.
- Tests first. Existing tests don't change, except those that expected a future date to be accepted.
  The plan lists them and explains why each one changes.

Out of scope:

- The third limitation (a done task dated today with a mileage below the vehicle's)
- Database schema changes and migrations: the highest mileage among tasks comes from a query.
- Other changes in `web/`.
- New packages.
- Deploy.

## Rules

- All data access goes through api/db/store.ts
- Every endpoint: validate input (400 with { error }), 404 for unknown ids
- Write tests first; `npm test` must be green before committing
- One logical change per commit; never commit to main, work on a branch
- Don't add dependencies without asking
- Never commit. Stop after the change and let me review it; I make the commits.
- When a version is merged, its rules move into the permanent sections and "Current version" describes the next one.
- `npm run typecheck` must pass in api/ and web/ before committing; CI and the hooks run it.
- Error messages are locked by tests in api/test/validation.test.ts; don't change them unless asked.
- Store methods are `async`: always use `await`. TypeScript doesn't catch every missing one.
- Routes don't need `try/catch`. Express 5 passes errors from `async` routes to the error handler.
- API responses never contain null; numbers stay numbers; completedAt is returned exactly as sent.
- Don't change column types in schema.prisma without asking: they keep the responses the same.
- Schema changes go through a new migration (npm run db:migrate), and the migration is committed. Never edit a migration that is already committed.
- Services throw `NotFoundError` or `RuleError` (api/services/errors.ts); app.ts answers them with 404 and 400.
- Rules that depend on stored data (mileage, done) live in the services. The service passes the rule to the store as `check`,
  and the store runs it in the transaction that locks the vehicle, before saving.
- The one business rule in store.ts: saving a done task raises the vehicle's mileage, in the same transaction.
- Tests use the test database (its name ends in \_test) and wipe it before every test. Never point tests at the development database.
- Prisma packages stay on major version 7.
- .env is not committed; .env.example is.

## Commands

- `npm install` — install packages for all folders (run in the project root, not in api/ or web/)
- `cd api && npm test` — run tests
- `cd api && npm run dev` — start API
- `cd web && npm run dev` - start the web app on http://localhost:3001 (start the API first)
- `cd web && npm test` — run web tests
- `npm run typecheck` in api/ or web/ — check types
- `docker compose up -d --wait` — start PostgreSQL (needed for the API and its tests)
- `cd api && npm run db:migrate` — create and apply a new migration after a schema change
- `cd api && npm run db:deploy` — apply committed migrations
- `cd api && npx prisma studio` — browse the data
