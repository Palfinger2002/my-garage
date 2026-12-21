# My Garage

Personal app to track repairs, replacements and upgrades for my car, scooter and motorcycle.

Each vehicle has tasks (repair, replace, upgrade, maintenance). A task marked `done` is the service history; there is no separate history entity.

The project has two apps: the REST API in `api/` and a Next.js web frontend in `web/`. Both use the Zod schemas and types in `shared/`, which describe every field once.

> **Data is kept in memory and is lost when the API restarts.**

## Getting started

Needs Node.js 22.18 or newer (Node runs the TypeScript files directly).

Install the packages once, from the project root. It covers `api/`, `web/` and `shared/` (npm workspaces):

```sh
npm install
```

Start the API first, then the web app, each in its own terminal:

```sh
cd api
npm run dev     # API with auto-reload on http://localhost:3000
```

```sh
cd web
npm run dev     # web app on http://localhost:3001
```

Then open http://localhost:3001.

### API scripts (in `api/`)

```sh
npm run dev        # start with auto-reload
npm start          # start without auto-reload
npm test           # run the tests, including the ones for the shared schemas
npm run typecheck  # tsc --noEmit
```

Set `PORT` to use a different port, e.g. `PORT=4000 npm start`. The web app always forwards to port 3000 (set in `web/next.config.ts`), so keep the default when you use it.

### Web scripts (in `web/`)

```sh
npm run dev        # development server on port 3001
npm run build      # production build
npm start          # serve the production build on port 3001 (run build first)
npm test           # tests for the helpers in web/lib/
npm run typecheck  # generate Next.js route types, then tsc --noEmit
```

## Web app

The browser only calls the web app: requests to `/api/...` are forwarded to the API on port 3000.

- **Garage** (`/`): lists your vehicles and adds new ones.
- **Vehicle** (`/vehicles/:id`): vehicle details, money spent and planned, and tasks in three columns (Planned, In progress, Done). You can edit or delete the vehicle (deleting it also deletes its tasks), and add, edit or delete a task or move it to another status. Moving it to Done asks for the date, the mileage and, optionally, the actual cost.

Money is shown in hryvnias and distances in kilometres.

## Endpoints

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| POST | `/vehicles` | Create a vehicle | 201 + vehicle |
| GET | `/vehicles` | List vehicles | 200 + array |
| GET | `/vehicles/:id` | Get a vehicle | 200 + vehicle |
| PATCH | `/vehicles/:id` | Update the fields you send | 200 + vehicle |
| DELETE | `/vehicles/:id` | Delete a vehicle and all its tasks | 204 |
| GET | `/vehicles/:id/summary` | Money spent and planned for a vehicle | 200 + `{ spent, planned }` |
| POST | `/vehicles/:id/tasks` | Create a task for a vehicle | 201 + task |
| GET | `/vehicles/:id/tasks` | List a vehicle's tasks | 200 + array |
| GET | `/vehicles/:id/tasks/:taskId` | Get a task | 200 + task |
| PATCH | `/vehicles/:id/tasks/:taskId` | Update the fields you send | 200 + task |
| DELETE | `/vehicles/:id/tasks/:taskId` | Delete a task | 204 |

In the summary, `spent` is the sum of `actualCost` of the vehicle's `done` tasks, and `planned` is the sum of `estimatedCost` of its tasks that are not done (`planned` and `in_progress`). A missing cost counts as 0. Both totals are rounded to 2 decimal places (costs of 0.1 and 0.2 give 0.3).

Errors are always JSON `{ "error": "message" }`:

- **400**: invalid input, including malformed JSON and a missing or non-object body. Also a vehicle PATCH with a `mileage` lower than the vehicle's current one; nothing in the patch is applied. Also a task that would be `done` without `completedAt` or `mileageAtCompletion`.
- **404**: unknown vehicle or task, or an unknown route. A task is only reachable through its own vehicle's URL. For task routes the vehicle is checked first, then the task, then the body.

Request bodies are JSON. On POST and PATCH, `id`, `vehicleId` and unknown fields are ignored. PATCH validates only the fields you send and leaves the others untouched (defaults are applied on create only).

## Fields

### Vehicle

| Field | Required | Rules | Default |
| --- | --- | --- | --- |
| `id` | server-set | UUID | |
| `type` | yes | `car`, `scooter` or `motorcycle` | |
| `name` | yes | non-empty string | |
| `make` | yes | non-empty string | |
| `model` | yes | non-empty string | |
| `year` | no | integer from 1900 to next year | not set |
| `mileage` | no | number >= 0; a PATCH can't set it below the current value (400), the same value is fine | `0` |

### Task

| Field | Required | Rules | Default |
| --- | --- | --- | --- |
| `id` | server-set | UUID | |
| `vehicleId` | server-set | taken from the URL | |
| `title` | yes | non-empty string | |
| `category` | yes | `repair`, `replace`, `upgrade` or `maintenance` | |
| `status` | no | `planned`, `in_progress` or `done` | `planned` |
| `priority` | no | `low`, `medium` or `high` | `medium` |
| `estimatedCost` | no | number >= 0 | not set |
| `actualCost` | no | number >= 0 | not set |
| `completedAt` | only when `status` is `done` | ISO date `YYYY-MM-DD` or ISO timestamp with timezone, e.g. `2026-12-01T10:30:00Z`; impossible dates like `2026-02-30` are rejected | not set |
| `mileageAtCompletion` | only when `status` is `done` | number >= 0 (`0` counts as given) | not set |
| `notes` | no | string (may be empty) | not set |

Any valid `status` can be set at any time (no transition rules). A task with status `done` is the service history, so it must have both `completedAt` and `mileageAtCompletion`, on POST and on PATCH. On PATCH the fields already stored on the task count, so `{"status":"done"}` alone works if the task already has both. If either is missing after the change the request fails with 400 and nothing is saved. The server never fills them in.

**Mileage follows done tasks.** Whenever a task is saved with status `done` (created, or updated so that it is `done`) and its `mileageAtCompletion` is above the vehicle's `mileage`, the vehicle's `mileage` is raised to that value. A lower value is allowed (past records) and leaves the vehicle alone. `planned` and `in_progress` tasks never change it, and moving a task back from `done` or deleting it never lowers it.

## Example

```sh
# start the API first: cd api && npm run dev

# create a vehicle (copy the "id" from the response)
curl -X POST http://localhost:3000/vehicles \
  -H 'Content-Type: application/json' \
  -d '{"type":"car","name":"Daily","make":"Toyota","model":"Corolla","year":2015,"mileage":120000}'

# create a task for it (replace VEHICLE_ID)
curl -X POST http://localhost:3000/vehicles/VEHICLE_ID/tasks \
  -H 'Content-Type: application/json' \
  -d '{"title":"Change oil","category":"maintenance","priority":"high","estimatedCost":80}'

# mark it done (replace TASK_ID)
curl -X PATCH http://localhost:3000/vehicles/VEHICLE_ID/tasks/TASK_ID \
  -H 'Content-Type: application/json' \
  -d '{"status":"done","completedAt":"2026-12-01","mileageAtCompletion":120500,"actualCost":75}'
```

## Known limitations

- A mistyped `mileageAtCompletion` on a done task (say `1200000` instead of `120000`) raises the vehicle's mileage. Because a vehicle's mileage can't be lowered, it can't be corrected afterwards: fixing or deleting the task does not bring it back down. We'll revisit this when data is persisted.
- Task dates (`completedAt`) in the future are accepted, and so is a done task dated today with a `mileageAtCompletion` below the vehicle's `mileage` (it counts as a past record and leaves the vehicle's mileage alone).
