# My Garage

Personal app to track repairs, replacements and upgrades for my vehicles
(car, scooter, motorcycle). Learning project — keep it simple.

## Structure

- `api/` — Express REST API, in-memory store first (api/db/store.js), tests with node:test + supertest
- `web/` — Next.js frontend (added later, not in v1)

## Domain

- Vehicle: id, type (car | scooter | motorcycle), name, model, make, year, mileage
- Task: id, vehicleId, title, category (repair | replace | upgrade | maintenance),
  status (planned | in_progress | done), priority (low | medium | high),
  estimatedCost, actualCost, completedAt, mileageAtCompletion, notes
- Task belongs to a vehicle. Usual flow is planned -> in_progress -> done, but it is not enforced.
  A done task IS the service history - no separate history entity.

## Current version: v2 (business rules)

In scope:

- A task with status done must have completedAt and mileageAtCompletion, on POST and on PATCH.
  If either is missing after the change, return 400. The server never fills them in.
- Vehicle mileage can't decrease: PATCH /vehicles/:id with a lower mileage returns 400.
- When a task is saved as done with mileageAtCompletion above the vehicle's mileage,
  raise the vehicle's mileage to that value. A lower value is allowed (past records).
- GET /vehicles/:id/summary returns { spent, planned }: spent is the sum of actualCost
  of done tasks, planned is the sum of estimatedCost of tasks that are not done.
  Missing costs count as 0.

Out of scope (don't add):

- Status transition rules: any valid status can be set at any time.
- Reminders, budgets, photos, export, frontend, database, auth.

## Rules

- All data access goes through api/db/store.js
- Every endpoint: validate input (400 with { error }), 404 for unknown ids
- Write tests first; `npm test` must be green before committing
- One logical change per commit; never commit to main, work on a branch
- Don't add dependencies without asking

## Commands

- `cd api && npm test` — run tests
- `cd api && npm run dev` — start API
