# My Garage

Personal app to track repairs, replacements and upgrades for my vehicles
(car, scooter, motorcycle). Learning project — keep it simple.

## Structure

- `api/` — Express REST API, in-memory store first (api/db/store.js), tests with node:test + supertest
- `web/` — Next.js frontend (v3), runs on port 3001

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
- Types for Vehicle, Task and the summary live in one file and match the API exactly.
- Components live in web/components, grouped by feature: shared/, garage/, vehicle/, tasks/.
  Each component has its own folder with its .tsx and its .module.css (e.g. tasks/TaskCard/).
  Styles used by several components go in shared/forms/.
- `npm run typecheck` (tsc --noEmit) must pass before committing.
- The web app calls the API only through a Next.js rewrite: `/api/*` -> `http://localhost:3000/*`.
- Garage page (/): list of vehicles and a form to add one.
- Vehicle page (/vehicles/[id]): vehicle details, spent/planned summary, and tasks
  in three columns: Planned, In progress, Done. A form to add a task, and buttons
  to move a task to another status.
- API errors ({ error }) are shown to the user.
- Tests: pure helpers (grouping tasks by status, formatting money) with node:test.
  The UI is checked by hand.

## Current version: v3.2 (edit and delete)

In scope:

- API: PATCH accepts null for optional fields (vehicle: year; task: estimatedCost,
  actualCost, completedAt, mileageAtCompletion, notes) and removes that field.
  Required fields can't be null. The done rule is checked after the change, as before.
- Web: edit and delete a task on its card; edit and delete a vehicle on its page.
- Deleting asks for confirmation on the page (no browser dialogs). Deleting a vehicle
  says how many tasks will be deleted with it, then goes back to the garage.
- Edit forms are prefilled with the current values. Clearing an optional field removes it.
- All new UI text is in English.

Out of scope (don't add):

- Undo, soft delete, history of changes.
- Changing the mileage rules: a vehicle's mileage still can't decrease.
- Database, auth, new dependencies.

## Rules

- All data access goes through api/db/store.js
- Every endpoint: validate input (400 with { error }), 404 for unknown ids
- Write tests first; `npm test` must be green before committing
- One logical change per commit; never commit to main, work on a branch
- Don't add dependencies without asking
- Never commit. Stop after the change and let me review it; I make the commits.

## Commands

- `cd api && npm test` — run tests
- `cd api && npm run dev` — start API
- `cd web && npm run dev` - start the web app on http://localhost:3001 (start the API first)
