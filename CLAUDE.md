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
- Task belongs to a vehicle; status goes planned -> in_progress -> done.
  A done task IS the service history - no separate history entity.

## Rules

- All data access goes through api/db/store.js
- Every endpoint: validate input (400 with { error }), 404 for unknown ids
- Write tests first; `npm test` must be green before committing
- One logical change per commit; never commit to main, work on a branch
- Don't add dependencies without asking

## Commands

- `cd api && npm test` — run tests
- `cd api && npm run dev` — start API
