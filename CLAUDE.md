# My Garage

Personal app to track repairs, replacements and upgrades for my vehicles
(car, scooter, motorcycle). Learning project — keep it simple.

## Structure

- `api/` — Express REST API, TypeScript, tests with node:test + supertest
- `web/` — Next.js frontend (v3), runs on port 3001
- `shared/` — Zod schemas and types used by both apps, imported as `@my-garage/shared`. No build step.
- The three folders are npm workspaces: one `package-lock.json` and one `node_modules`, at the root.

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
- Pages and their data loading live next to the route: app/<route>/\_components/
  (e.g. app/vehicles/[id]/\_components/VehicleView.tsx).
- Reusable components live in web/components, grouped by feature: garage/, vehicle/, tasks/, shared/.
  A feature folder may import from components/shared/, but not from another feature.
- Form fields shared by the add and edit forms live in one component (e.g. tasks/TaskFields).
- Components and pages import with the @/ alias (e.g. @/lib/api). Files in lib/ import each
  other with relative paths and the .ts extension, because node:test runs them directly.
- `npm run typecheck` (tsc --noEmit) must pass before committing.
- The web app calls the API only through a Next.js rewrite: `/api/*` -> `http://localhost:3000/*`.
- Garage page (/): list of vehicles and a form to add one.
- Vehicle page (/vehicles/[id]): vehicle details, spent/planned summary, and tasks
  in three columns: Planned, In progress, Done. A form to add a task, and buttons
  to move a task to another status.
- API errors ({ error }) are shown to the user.
- Tests: pure helpers (grouping tasks by status, formatting money) with node:test.
  The UI is checked by hand.

## Current version: Add Zod for check same types in API.

In scope:

- No build step: the shared schemas must work with Node type stripping in api/ and with Next.js in web/.
- All existing API tests pass without changes.
- Zod schemas in one shared place describe every field only once.
- Types come from the schemas (z.infer)
- API checks data through schemes. validation.ts go on Zod.
- Error messages are the same as before.
- Tests for schemas: few examples for correct and invalid data.
- CI and commands for start update, if change way to install packages.

Out of scope:

- Any change behaviour API; status, texts mistakes, answers.
- Business-rules stay at same place.
- Web forms don't switch to Zod. Checks in forms make together with Server Actions.
- No database or service layer.
- Dependencies: only zod. No build tools.

## Rules

- All data access goes through api/db/store.ts
- Every endpoint: validate input (400 with { error }), 404 for unknown ids
- Write tests first; `npm test` must be green before committing
- One logical change per commit; never commit to main, work on a branch
- Don't add dependencies without asking
- Never commit. Stop after the change and let me review it; I make the commits.
- When a version is merged, its rules move into the permanent sections and "Current version" describes the next one.
- Add `npm run typecheck` (tsc --noEmit) to api/. CI runs it, and the api hook runs it with the tests.

## Commands

- `npm install` — install packages for all folders (run in the project root, not in api/ or web/)
- `cd api && npm test` — run tests
- `cd api && npm run dev` — start API
- `cd web && npm run dev` - start the web app on http://localhost:3001 (start the API first)
