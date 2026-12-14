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

## Current version: v3 (web frontend)

In scope:

- Next.js ap in `web/` (App Router, JavaScript, CSS Modules), dev server on port 3001.
- The web calls the API only through a Next.js rewrite: /api/_ -> http://localhost:3000/_.
- Garage page (/): list of vehicles and a from to add one.
- Vehicle page (/vehicles/[id]): vehicle details, spent/planned summary, and tasks in three columns: `Planned, In progress, Done`. A form to add a task, and buttons to move a task to another status.
- Moving a task to Done opens a small form: completedAt prefilled with today and
  mileageAtCompletion with the vehicle's mileage, both editable.
- API errors ({ error }) are shown to the user.
- Tests: pure helpers (grouping tasks by status, formatting money) with node:test.
  The UI is checked by hand.

Out of scope (don't add):

- Any change to api/.
- Editing or deleting from the UI, drag and drop.
- Auth, database, reminders, budgets, photos, export.
- Dependencies other than next, react and react-dom.

## Rules

- All data access goes through api/db/store.js
- Every endpoint: validate input (400 with { error }), 404 for unknown ids
- Write tests first; `npm test` must be green before committing
- One logical change per commit; never commit to main, work on a branch
- Don't add dependencies without asking

## Commands

- `cd api && npm test` — run tests
- `cd api && npm run dev` — start API
- `cd web && npm run dev` - start the web app on http://localhost:3001 (start the API first)
