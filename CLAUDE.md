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
- completedAt can't be later than tomorrow (server time, UTC): 400 "completedAt can not be in the future".
  One day of slack covers every time zone.
- POST /vehicles/:id/mileage-correction can lower a vehicle's mileage, but not below the highest
  mileageAtCompletion among its done tasks (400). The normal PATCH still can't lower it.
- Text fields have maximum lengths, set in the Zod schemas in shared/ and covered by tests.

## API key and health check

- GET /health returns 200 when the API is up and can reach the database, 503 when it can't. It needs no API key.
- Every other request needs the secret key from API_KEY in the X-API-Key header; without it the API returns 401.
  The Next.js server sends the key with every request. It never reaches the browser. Tests use a key too.

## Demo and deploy

- The public demo: the web app on Vercel, the API on Render (render.yaml), the database on Neon. Free plans only.
  The steps are in the README, section "Deploy".
- The API listens on PORT. Migrations run on every deploy.
- api/.env.example and web/.env.example list every variable. Add new ones there.
- npm run db:seed (in api/) empties the database and fills it with demo data (api/db/demoData.ts):
  the three vehicles and their tasks from the README screenshots.
- A scheduled GitHub Actions workflow (reset-demo.yml) runs the seed against the production database every night.
  The database address is the GitHub secret PRODUCTION_DATABASE_URL.
- The "Demo" banner at the top of every page says that everyone sees the same garage and that it resets every night.
- While the API is waking up (cold start), the page shows a clear message, not an error.

## Web app

- Next.js app in web/ (App Router, TypeScript in strict mode, CSS Modules), dev server on port 3001.
- Types for Vehicle, Task and the summary come from `shared/schemas.ts`. `web/lib/types.ts` only re-exports them.
- Import only types from `@my-garage/shared` in web/ (a normal import sends Zod to the browser). The lists for
  selects come from `@my-garage/shared/options`.
- Pages (page.tsx) load their data on the server. Parts of a page that only it uses live next to it in
  `app/<route>/_components/` (e.g. `app/vehicles/[id]/_components/VehicleControls.tsx`).
- Reusable components live in web/components, grouped by feature: garage/, vehicle/, tasks/, shared/.
  A feature folder may import from components/shared/, but not from another feature.
- Form fields shared by the add and edit forms live in one component (e.g. tasks/TaskFields).
- Components and pages import with the @/ alias (e.g. @/lib/api). Files in lib/ import each
  other with relative paths and the .ts extension, because node:test runs them directly.
- Only the Next.js server calls the API, at the address in API_URL (web/.env.example). The browser never calls it.
  `web/lib/api.ts` starts with `import 'server-only'`, so the build fails if a client component imports it.
- Garage page (/): list of vehicles and a form to add one.
- Vehicle page (/vehicles/[id]): vehicle details, spent/planned summary, and tasks
  in three columns: Planned, In progress, Done. Forms to add, edit and delete tasks,
  buttons to move a task to another status, editing and deleting the vehicle,
  and a form to correct the mileage.
- API errors ({ error }) are shown to the user.
- Numbers use the uk-UA format with English units: money as "1 650,50 UAH", distance as "120 000 km"
  (web/lib/format.ts), also in form labels.
- API values are shown with readable labels (web/lib/labels.ts), e.g. "In progress". The values sent to the API don't change.
- The site icon is web/app/icon.svg. The README has screenshots of the garage and vehicle pages
  (docs/screenshots/), taken with the Playwright MCP; retake them when those pages change visibly.
- Tests: pure helpers with node:test (formatting, grouping tasks, turning form data into API bodies in lib/requests.ts).
  The UI is checked with the Playwright MCP and by hand.

## Styles

- CSS Modules and globals.css only.
- Shared values (colours, spacing, radius, font sizes, control height) are variables in web/app/globals.css.
- The base look of buttons and fields is in globals.css, in `:where()` so a module class can override it.
  A plain button is secondary, a submit button is primary. Don't copy these rules into modules.
- Every control has hover (only under `@media (hover: hover)`), active and disabled states, and a visible
  `:focus-visible` outline. Contrast: at least 4.5:1 for text, 3:1 for control borders.
- Movement and transitions only under `prefers-reduced-motion: no-preference`.
- The layout works on a phone, a tablet and a desktop: up to 48rem forms take the full width;
  below 60rem the task columns stack; up to 48rem or with a touch pointer, tap targets are at least 44px
  and field text at least 16px (iOS zooms in otherwise).
- A button that leads to deleting has red text; the button that really deletes is filled red.

## Current version

Not decided yet.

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
- Tests use the test database (its name ends in `_test`) and wipe it before every test. Never point tests at the development database.
- Prisma packages stay on major version 7.
- .env is not committed; .env.example is.
- After a change in web/, check the affected pages in the browser with the Playwright MCP.
- Every change goes through a Server Action in `web/actions/`. It calls `runAction`, which returns
  `{ error }` instead of throwing (in production Next.js hides the text of thrown errors) and calls revalidatePath.
- Forms use onSubmit with `useServerAction`, not `<form action>`: React would clear the form even when the API says no,
  and the typed values must stay.
- "use client" only for parts the user interacts with. A card that only shows data stays on the server,
  its buttons live in a separate client component (e.g. TaskCard and TaskActions).
- `app/(garage)/` is a route group: the parentheses group files without adding to the URL.
- The vehicle layout checks that the vehicle exists before loading.tsx is sent, so an unknown vehicle gets a real 404.
- `useServerAction` uses `unstable_rethrow`: check it first when upgrading Next.js.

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
