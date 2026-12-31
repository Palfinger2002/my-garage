import { z } from 'zod';
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, VEHICLE_TYPES } from './options.ts';

// The only place that describes the domain fields. The API checks request bodies with these schemas,
// and both apps take their types from them. Business rules (a done task needs completedAt and
// mileageAtCompletion, mileage can't decrease) are not here: they live in the API.
//
// The API reports the first error, and Zod checks fields in the order they are written here.

// --- Field helpers: the error texts are shown to the user ---

// A missing field and a wrong value have different texts.
const requiredOr = (field: string, message: string) => (issue: { input?: unknown }) =>
  issue.input === undefined ? `${field} is required` : message;

const tooLong = (field: string, max: number) => ({ error: `${field} must be at most ${max} characters` });

// Checked with refine, not .trim(): trim would change the saved text.
const nonEmptyString = (field: string, max: number) => {
  const message = `${field} must be a non-empty string`;
  return z
    .string({ error: requiredOr(field, message) })
    .refine((s) => s.trim().length > 0, { error: message })
    .max(max, tooLong(field, max));
};

const oneOf = <const T extends readonly string[]>(field: string, options: T) =>
  z.enum(options, { error: requiredOr(field, `${field} must be one of: ${options.join(', ')}`) });

// z.number() already rejects NaN and Infinity.
const nonNegativeNumber = (field: string) => {
  const message = `${field} must be a number >= 0`;
  return z.number({ error: requiredOr(field, message) }).min(0, { error: message });
};

// The limit is calculated on every check, so it stays right when the server runs over New Year.
const maxYear = () => new Date().getFullYear() + 1;
const yearError = () => `year must be an integer between 1900 and ${maxYear()}`;
const year = z
  .number({ error: yearError })
  .refine((v) => Number.isInteger(v) && v >= 1900 && v <= maxYear(), { error: yearError });

// "YYYY-MM-DD" or a full ISO timestamp with a timezone ("...T10:30[:00[.123]]Z" / "+02:00").
// Checked by hand so impossible dates like 2026-02-30 are rejected (Date.parse is too lenient).
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-](\d{2}):(\d{2}))$/;

function isRealDate(str: string): boolean {
  const m = ISO_DATE.exec(str);
  if (!m) return false;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

function isIsoDateOrTimestamp(v: string): boolean {
  if (ISO_DATE.test(v)) return isRealDate(v);
  const m = ISO_TIMESTAMP.exec(v);
  if (!m) return false;
  const [, date, hour, minute, second = '0', offsetHour = '0', offsetMinute = '0'] = m;
  return (
    isRealDate(date) &&
    Number(hour) <= 23 &&
    Number(minute) <= 59 &&
    Number(second) <= 59 &&
    Number(offsetHour) <= 23 &&
    Number(offsetMinute) <= 59
  );
}

const DATE_ERROR = 'completedAt must be an ISO date (YYYY-MM-DD) or timestamp';

// Tomorrow in UTC is still allowed: in timezones ahead of UTC it can already be today.
// Calculated on every check, like the year limit. Date.parse reads YYYY-MM-DD as midnight UTC.
function isNotInFuture(v: string): boolean {
  const now = new Date();
  const dayAfterTomorrow = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 2);
  return Date.parse(v) < dayAfterTomorrow;
}

// A value can fail several checks; the first error is the one reported.
// The maximum length is for timestamps: their seconds may have any number of decimals.
const isoDate = z
  .string({ error: DATE_ERROR })
  .refine(isIsoDateOrTimestamp, { error: DATE_ERROR })
  .refine(isNotInFuture, { error: 'completedAt can not be in the future' })
  .max(40, tooLong('completedAt', 40));

const bodyError = { error: 'Request body must be a JSON object' };

// --- What the API returns. Optional fields are left out of the JSON when not set (never null) ---

// No defaults here: .partial() keeps them, so a PATCH would reset fields that were not sent.
export const vehicleSchema = z.object(
  {
    id: z.string(),
    type: oneOf('type', VEHICLE_TYPES),
    name: nonEmptyString('name', 50),
    make: nonEmptyString('make', 50),
    model: nonEmptyString('model', 50),
    year: year.optional(),
    mileage: nonNegativeNumber('mileage'),
  },
  bodyError,
);

export const taskSchema = z.object(
  {
    id: z.string(),
    vehicleId: z.string(),
    title: nonEmptyString('title', 100),
    category: oneOf('category', TASK_CATEGORIES),
    status: oneOf('status', TASK_STATUSES),
    priority: oneOf('priority', TASK_PRIORITIES),
    estimatedCost: nonNegativeNumber('estimatedCost').optional(),
    actualCost: nonNegativeNumber('actualCost').optional(),
    completedAt: isoDate.optional(), // required when status is done (checked in the API)
    mileageAtCompletion: nonNegativeNumber('mileageAtCompletion').optional(), // same
    notes: z.string({ error: 'notes must be a string' }).max(1000, tooLong('notes', 1000)).optional(),
  },
  bodyError,
);

// GET /vehicles/:id/summary
export const summarySchema = z.object({ spent: z.number(), planned: z.number() });

// Every error body.
export const apiErrorSchema = z.object({ error: z.string() });

// --- Request bodies, made from the schemas above. The server sets the ids; unknown fields are dropped ---

const vehicleBody = vehicleSchema.omit({ id: true });
const taskBody = taskSchema.omit({ id: true, vehicleId: true });

// POST /vehicles
export const newVehicleSchema = vehicleBody.extend({
  mileage: vehicleBody.shape.mileage.default(0),
});

// POST /vehicles/:id/tasks
export const newTaskSchema = taskBody.extend({
  status: taskBody.shape.status.default('planned'),
  priority: taskBody.shape.priority.default('medium'),
});

// POST /vehicles/:id/mileage-correction
export const mileageCorrectionSchema = vehicleBody.pick({ mileage: true });

// PATCH bodies: only the fields that are sent are changed. null removes an optional field; required
// fields can't be null.

// PATCH /vehicles/:id
export const vehiclePatchSchema = vehicleBody.partial().extend({
  year: vehicleBody.shape.year.nullish(),
});

// PATCH /vehicles/:id/tasks/:taskId
export const taskPatchSchema = taskBody.partial().extend({
  estimatedCost: taskBody.shape.estimatedCost.nullish(),
  actualCost: taskBody.shape.actualCost.nullish(),
  completedAt: taskBody.shape.completedAt.nullish(),
  mileageAtCompletion: taskBody.shape.mileageAtCompletion.nullish(),
  notes: taskBody.shape.notes.nullish(),
});

// --- Types ---

export type Vehicle = z.infer<typeof vehicleSchema>;
export type Task = z.infer<typeof taskSchema>;
export type VehicleType = Vehicle['type'];
export type TaskCategory = Task['category'];
export type TaskStatus = Task['status'];
export type TaskPriority = Task['priority'];
export type Summary = z.infer<typeof summarySchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;

// What the client sends: z.input, because fields with a default may be left out.
export type NewVehicle = z.input<typeof newVehicleSchema>;
export type NewTask = z.input<typeof newTaskSchema>;
export type MileageCorrection = z.infer<typeof mileageCorrectionSchema>;
export type VehiclePatch = z.infer<typeof vehiclePatchSchema>;
export type TaskPatch = z.infer<typeof taskPatchSchema>;
