# My Garage

An app to track repairs, replacements and upgrades for my car, scooter and motorcycle.

**Live demo: https://my-garage-beige.vercel.app**

The first load can take about a minute, because the free API sleeps when nobody uses it. Everyone sees and changes the same garage, and the demo resets every night.

The garage page:

![The garage page: three vehicle cards and the form to add a vehicle](docs/screenshots/garage.png)

The vehicle page:

![The vehicle page: vehicle details, spent and planned totals, tasks in the Planned, In progress and Done columns, and the form to add a task](docs/screenshots/vehicle.png)

## Features

- Add, edit and delete vehicles (car, scooter, motorcycle).
- Add, edit and delete tasks, and move them between three columns: Planned, In progress, Done.
- Done tasks are the service history: each one has a date and a mileage.
- Money spent and planned for each vehicle.
- A done task with a higher mileage raises the vehicle's mileage. A separate form corrects a mistyped mileage.
- A message instead of an error while the API is waking up.

## Tech stack

- **Frontend:** Next.js 16 (App Router, Server Components, Server Actions), React 19, TypeScript, CSS Modules
- **Backend:** Node.js, Express 5, TypeScript, Zod 4 (the schemas are shared with the web app)
- **Database:** PostgreSQL 18, Prisma 7
- **Testing and CI:** node:test, supertest, GitHub Actions
- **Hosting:** Vercel (web app), Render (API), Neon (database), all on free plans

## Architecture

```mermaid
flowchart LR
    browser["Browser"] --> web["Next.js<br/>(Vercel)"]
    web -->|"JSON + X-API-Key"| api["Express API<br/>(Render)"]
    api -->|"Prisma"| db[("PostgreSQL<br/>(Neon)")]
```

The browser never calls the API. Every API request needs a secret key (except the health check), and anything sent to the browser can be read by its user, so only the Next.js server has the key. Pages load their data on that server and changes go through Server Actions; [`web/lib/api.ts`](web/lib/api.ts) imports `server-only`, so the build fails if a client component imports it.

## Testing and CI

- **API: 491 tests.** They check the endpoints, input validation and its error messages, the business rules, the API key, the demo data, and the database layer. They run against a real PostgreSQL test database.
- **Web: 79 tests.** They check the helper functions: formatting, labels, turning form data into API requests, grouping tasks, and the API client. There are no automated UI tests; I check the pages by hand and with the Playwright MCP.
- **CI:** [GitHub Actions](.github/workflows/ci.yml) runs the tests and the type check of both apps, and builds the web app, on every pull request and on every push to `main`. `main` requires both jobs to pass.

## How I built this with Claude Code

The code was written with an AI assistant, Claude Code, and reviewed by me.

- **Scope:** [`CLAUDE.md`](CLAUDE.md) holds the rules of the project. For most versions it also had a "Current version" section with what is in scope and what is not. After a merge, its rules move into the permanent sections ([history of the file](https://github.com/Palfinger2002/my-garage/commits/main/CLAUDE.md)).
- **Plan mode:** Claude proposes a plan and I correct it before the code is written. For example, the first plan for v1 included rules that belonged to v2.
- **Tests first:** the rule in `CLAUDE.md` is to write the tests before the code.
- **Review:** [`/review-commit`](.claude/skills/review-commit/SKILL.md), added after v2, runs the tests and type checks and answers six questions about the uncommitted changes. One of them is how to break the new code on purpose to see if a test fails. I use it before I commit.
- **Hooks:** added on 18 December 2026, after Claude committed on its own. [One hook](.claude/hooks/block-git-commit.sh) blocks `git commit` and `git push` when Claude tries to run them, and since 21 December also `gh pr merge`. [Two others](.claude/hooks) run after Claude edits a file: a type check for `web/` and `shared/`, and a type check plus the API tests for `api/` and `shared/`.
- **Playwright MCP:** added on 30 December 2026 ([`.mcp.json`](.mcp.json)). Claude opens the changed pages in a browser and checks them.
- **Notes:** [`LEARNING.md`](LEARNING.md) lists what worked, Claude's mistakes, my mistakes, and what I changed after them.

## Project structure

Each vehicle has tasks (repair, replace, upgrade, maintenance). A task marked `done` is the service history; there is no separate history entity.

The project has two apps: the REST API in `api/` and a Next.js web frontend in `web/`. Both use the Zod schemas and types in `shared/`, which describe every field once.

The API stores its data in PostgreSQL through [Prisma](https://www.prisma.io).

## Getting started

Needs Node.js 22.18 or newer (Node runs the TypeScript files directly) and Docker with Docker Compose (for PostgreSQL).

Install the packages once, from the project root. It covers `api/`, `web/` and `shared/` (npm workspaces):

```sh
npm install
```

It also generates the Prisma client into `api/generated/`, which is not committed.

### Database

Set it up once, from the project root:

```sh
docker compose up -d --wait   # start PostgreSQL on 127.0.0.1:5432
cp api/.env.example api/.env  # the database addresses and the API key (api/.env is not committed)
cd api
npm run db:deploy             # create the tables
```

Later you only need `docker compose up -d --wait`. After pulling new changes, run `npm install` in the project root and `npm run db:deploy` in `api/`.

The data is kept in a Docker volume, so it survives a restart of the API or the container. `docker compose stop` stops the database and `docker compose down` removes the container; both keep the data. **`docker compose down -v` deletes the data.** To start over, run `docker compose down -v`, then `docker compose up -d --wait` and `npm run db:deploy`.

To try the app with the data from the screenshots above, run `npm run db:seed` in `api/`. **It first deletes everything in the database.**

### Web app settings

Once, from the project root:

```sh
cp web/.env.example web/.env  # the address and the key of the API (web/.env is not committed)
```

### Run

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
npm run db:deploy    # apply the committed migrations to the development database
npm run db:migrate   # after editing prisma/schema.prisma: create and apply a new migration
npm run db:generate  # after editing prisma/schema.prisma: regenerate the Prisma client
npm run db:seed      # DELETE everything in the development database and fill it with the demo garage
```

`npm run dev` and `npm start` read `api/.env`. The database address is `DATABASE_URL`. The API doesn't start without `API_KEY`; it must be the same as `API_KEY` in `web/.env`.

`npm test` needs PostgreSQL running and `api/.env`. It uses its own databases (`TEST_DATABASE_URL` and the same name with `_2`), creates and migrates them itself, and deletes their data before every test. The development data is not touched. Test files run one at a time, so don't start two test runs at once.

Set `PORT` to use a different port, e.g. `PORT=4000 npm start`. The web app calls the address in `API_URL` (`web/.env`), so change it there too.

### Web scripts (in `web/`)

```sh
npm run dev        # development server on port 3001
npm run build      # production build
npm start          # serve the production build on port 3001 (run build first)
npm test           # tests for the helpers in web/lib/
npm run typecheck  # generate Next.js route types, then tsc --noEmit
```

## Web app

The browser only calls the web app. Pages are loaded on the Next.js server, which calls the API at `API_URL` and sends the secret `API_KEY` with every request. The key never reaches the browser. Changes go through Server Actions, which also run on the Next.js server.

The free hosting stops the API when nobody uses it, and starting it again takes about a minute. If the API doesn't answer within 5 seconds, the page says that the demo is waking up and updates by itself. A form says that nothing was saved and keeps the typed values. Locally you see the same message when the API is not running; the terminal of the web app shows the address it tried.

- **Garage** (`/`): lists your vehicles and adds new ones.
- **Vehicle** (`/vehicles/:id`): vehicle details, money spent and planned, and tasks in three columns (Planned, In progress, Done). You can edit or delete the vehicle (deleting it also deletes its tasks), correct a mistyped mileage, and add, edit or delete a task or move it to another status. Moving it to Done asks for the date, the mileage and, optionally, the actual cost.

Money is shown in hryvnias and distances in kilometres, for example "1 650,50 UAH" and "120 000 km".

## Endpoints

Every request except `GET /health` needs the secret key from `API_KEY` in the `X-API-Key` header.

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| GET | `/health` | Check that the API is up and can reach the database | 200 + `{ "status": "ok" }` |
| POST | `/vehicles` | Create a vehicle | 201 + vehicle |
| GET | `/vehicles` | List vehicles | 200 + array |
| GET | `/vehicles/:id` | Get a vehicle | 200 + vehicle |
| PATCH | `/vehicles/:id` | Update the fields you send | 200 + vehicle |
| POST | `/vehicles/:id/mileage-correction` | Correct the mileage, also to a lower value | 200 + vehicle |
| DELETE | `/vehicles/:id` | Delete a vehicle and all its tasks | 204 |
| GET | `/vehicles/:id/summary` | Money spent and planned for a vehicle | 200 + `{ spent, planned }` |
| POST | `/vehicles/:id/tasks` | Create a task for a vehicle | 201 + task |
| GET | `/vehicles/:id/tasks` | List a vehicle's tasks | 200 + array |
| GET | `/vehicles/:id/tasks/:taskId` | Get a task | 200 + task |
| PATCH | `/vehicles/:id/tasks/:taskId` | Update the fields you send | 200 + task |
| DELETE | `/vehicles/:id/tasks/:taskId` | Delete a task | 204 |

In the summary, `spent` is the sum of `actualCost` of the vehicle's `done` tasks, and `planned` is the sum of `estimatedCost` of its tasks that are not done (`planned` and `in_progress`). A missing cost counts as 0. Both totals are rounded to 2 decimal places (costs of 0.1 and 0.2 give 0.3).

Errors are always JSON `{ "error": "message" }`:

- **400**: invalid input, including malformed JSON and a missing or non-object body. Also a vehicle PATCH with a `mileage` lower than the vehicle's current one; nothing in the patch is applied. Also a task that would be `done` without `completedAt` or `mileageAtCompletion`, a `completedAt` in the future, and a mileage correction below the vehicle's highest done task.
- **401**: the `X-API-Key` header is missing or wrong. Checked before everything else, also for an unknown route.
- **404**: unknown vehicle or task, or an unknown route. A task is only reachable through its own vehicle's URL. For task routes the vehicle is checked first, then the task, then the body.
- **503**: only from `/health`, when the database can't be reached.

Request bodies are JSON. On POST and PATCH, `id`, `vehicleId` and unknown fields are ignored. PATCH validates only the fields you send and leaves the others untouched (defaults are applied on create only).

## Fields

### Vehicle

| Field | Required | Rules | Default |
| --- | --- | --- | --- |
| `id` | server-set | UUID | |
| `type` | yes | `car`, `scooter` or `motorcycle` | |
| `name` | yes | non-empty string, at most 50 characters | |
| `make` | yes | non-empty string, at most 50 characters | |
| `model` | yes | non-empty string, at most 50 characters | |
| `year` | no | integer from 1900 to next year | not set |
| `mileage` | no | number >= 0; a PATCH can't set it below the current value (400), the same value is fine; to lower it, use the mileage correction | `0` |

### Task

| Field | Required | Rules | Default |
| --- | --- | --- | --- |
| `id` | server-set | UUID | |
| `vehicleId` | server-set | taken from the URL | |
| `title` | yes | non-empty string, at most 100 characters | |
| `category` | yes | `repair`, `replace`, `upgrade` or `maintenance` | |
| `status` | no | `planned`, `in_progress` or `done` | `planned` |
| `priority` | no | `low`, `medium` or `high` | `medium` |
| `estimatedCost` | no | number >= 0 | not set |
| `actualCost` | no | number >= 0 | not set |
| `completedAt` | only when `status` is `done` | ISO date `YYYY-MM-DD` or ISO timestamp with timezone, e.g. `2026-12-01T10:30:00Z`; impossible dates like `2026-02-30` are rejected, and so are dates later than tomorrow (server time, UTC); at most 40 characters | not set |
| `mileageAtCompletion` | only when `status` is `done` | number >= 0 (`0` counts as given) | not set |
| `notes` | no | string (may be empty), at most 1000 characters | not set |

Any valid `status` can be set at any time (no transition rules). A task with status `done` is the service history, so it must have both `completedAt` and `mileageAtCompletion`, on POST and on PATCH. On PATCH the fields already stored on the task count, so `{"status":"done"}` alone works if the task already has both. If either is missing after the change the request fails with 400 and nothing is saved. The server never fills them in.

**Mileage follows done tasks.** Whenever a task is saved with status `done` (created, or updated so that it is `done`) and its `mileageAtCompletion` is above the vehicle's `mileage`, the vehicle's `mileage` is raised to that value. A lower value is allowed (past records) and leaves the vehicle alone. `planned` and `in_progress` tasks never change it, and moving a task back from `done` or deleting it never lowers it.

**Correcting the mileage.** `POST /vehicles/:id/mileage-correction` with `{ "mileage": 120000 }` is the only way to lower a vehicle's mileage. It can't go below the highest `mileageAtCompletion` of the vehicle's `done` tasks: the request fails with 400 and the error names that value. If a mistyped task raised the mileage, fix or delete that task first, then correct the vehicle.

## Example

```sh
# start the API first: cd api && npm run dev
# the key is API_KEY from api/.env

# create a vehicle (copy the "id" from the response)
curl -X POST http://localhost:3000/vehicles \
  -H 'X-API-Key: local-dev-key' \
  -H 'Content-Type: application/json' \
  -d '{"type":"car","name":"Daily","make":"Toyota","model":"Corolla","year":2015,"mileage":120000}'

# create a task for it (replace VEHICLE_ID)
curl -X POST http://localhost:3000/vehicles/VEHICLE_ID/tasks \
  -H 'X-API-Key: local-dev-key' \
  -H 'Content-Type: application/json' \
  -d '{"title":"Change oil","category":"maintenance","priority":"high","estimatedCost":80}'

# mark it done (replace TASK_ID)
curl -X PATCH http://localhost:3000/vehicles/VEHICLE_ID/tasks/TASK_ID \
  -H 'X-API-Key: local-dev-key' \
  -H 'Content-Type: application/json' \
  -d '{"status":"done","completedAt":"2026-12-01","mileageAtCompletion":120500,"actualCost":75}'
```

## Deploy

The public demo runs on free plans: the web app on Vercel, the API on Render, the database on Neon. Do it in this order:

1. **Neon**: create a project with PostgreSQL 18 and a database `garage`. Copy the **direct** address (without `-pooler` in the host): migrations need it, and one small API doesn't need the pooler.
2. **Render**: New → Blueprint, choose this repository. [`render.yaml`](render.yaml) has all the settings; Render asks only for `DATABASE_URL` and `API_KEY`. Every deploy first applies the new migrations. If one fails, the old version keeps running.
3. **GitHub**: add the secret `PRODUCTION_DATABASE_URL`, then run the workflow "Reset the demo" once. It fills the empty database.
4. **Vercel**: import this repository and set Root Directory to `web`. Add `API_URL` and `API_KEY`.

| Where | Variable | Example |
| --- | --- | --- |
| Vercel | `API_URL` | `https://my-garage-api.onrender.com` (no `/` at the end) |
| Vercel | `API_KEY` | a long random value, from `openssl rand -hex 32` |
| Render | `DATABASE_URL` | `postgresql://user:password@ep-example-123.eu-central-1.aws.neon.tech/garage?sslmode=require` |
| Render | `API_KEY` | the same value as on Vercel |
| Render | `NODE_VERSION` | `24`, already in `render.yaml` |
| Render | `PORT` | `10000`; Render sets it by itself |
| GitHub secret | `PRODUCTION_DATABASE_URL` | the same address as `DATABASE_URL` on Render |

To check the API: `https://<your API>.onrender.com/health` answers `{ "status": "ok" }`. After a change of `API_KEY`, change it in both places and deploy both again.

## Nightly reset of the demo

In the public demo everyone sees and changes the same garage; a banner at the top of every page says so. The GitHub Actions workflow [`reset-demo.yml`](.github/workflows/reset-demo.yml) runs `npm run db:seed` against the production database every night at 01:17 UTC. You can also start it by hand: Actions → Reset the demo → Run workflow.

- It needs one repository secret: `PRODUCTION_DATABASE_URL`, the address of the production database (Settings → Secrets and variables → Actions). Without it the run fails and nothing is deleted.
- The schedule works only when the workflow file is on the `main` branch.
- GitHub turns off scheduled workflows in a public repository after 60 days without activity. Turn it on again in the Actions tab.

## Known limitations

- A done task dated today with a `mileageAtCompletion` below the vehicle's `mileage` is accepted (it counts as a past record and leaves the vehicle's mileage alone).
- Text containing the NUL character (`\u0000` in a JSON body, or `%00` in an id in the URL) returns 500: PostgreSQL can't store it.
- An unpaired surrogate in text (e.g. `\ud800`) is saved as the replacement character `�`.

## License

[MIT](LICENSE)
