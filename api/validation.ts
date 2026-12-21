import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, VEHICLE_TYPES } from './types.ts';
import type { Task, TaskPatch, Vehicle, VehiclePatch } from './types.ts';

// Either the validated value or an error message, never both.
type Result<T> = { value: T; error?: undefined } | { error: string; value?: undefined };

// Each rule returns an error message, or null when the value is fine. The value comes straight from
// the JSON body, so it can be anything (unknown).
type Rule = (v: unknown) => string | null;

const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isOneOf = <T>(list: readonly T[], v: unknown): v is T => (list as readonly unknown[]).includes(v);

const vehicleRules = {
  type: (v) => (isOneOf(VEHICLE_TYPES, v) ? null : `type must be one of: ${VEHICLE_TYPES.join(', ')}`),
  name: (v) => (isNonEmptyString(v) ? null : 'name must be a non-empty string'),
  make: (v) => (isNonEmptyString(v) ? null : 'make must be a non-empty string'),
  model: (v) => (isNonEmptyString(v) ? null : 'model must be a non-empty string'),
  year: (v) => {
    const max = new Date().getFullYear() + 1;
    return typeof v === 'number' && Number.isInteger(v) && v >= 1900 && v <= max
      ? null
      : `year must be an integer between 1900 and ${max}`;
  },
  mileage: (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? null : 'mileage must be a number >= 0'),
} satisfies Record<string, Rule>;
type VehicleField = keyof typeof vehicleRules;

const VEHICLE_REQUIRED: VehicleField[] = ['type', 'name', 'make', 'model'];
// Optional fields a PATCH may set to null, which removes them. Everything else rejects null.
const VEHICLE_CLEARABLE: VehicleField[] = ['year'];

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === 'object' && !Array.isArray(v);

// Validates a vehicle body. Returns { value } with only the known fields, or { error }.
//   partial: false (POST)  -> required fields must be present, mileage defaults to 0
//   partial: true  (PATCH) -> only the fields that were sent are validated, no defaults;
//                             null on a clearable field is kept as null (the store removes the field)
// The two overloads tell TypeScript which value type each mode returns.
export function validateVehicle(body: unknown, options?: { partial?: false }): Result<Omit<Vehicle, 'id'>>;
export function validateVehicle(body: unknown, options: { partial: true }): Result<VehiclePatch>;
export function validateVehicle(
  body: unknown,
  { partial = false }: { partial?: boolean } = {},
): Result<Omit<Vehicle, 'id'> | VehiclePatch> {
  if (!isPlainObject(body)) return { error: 'Request body must be a JSON object' };

  const value: Record<string, unknown> = {};
  for (const field of Object.keys(vehicleRules) as VehicleField[]) {
    if (body[field] === undefined) {
      if (!partial && VEHICLE_REQUIRED.includes(field)) return { error: `${field} is required` };
      continue;
    }
    if (partial && body[field] === null && VEHICLE_CLEARABLE.includes(field)) {
      value[field] = null;
      continue;
    }
    const error = vehicleRules[field](body[field]);
    if (error) return { error };
    value[field] = body[field];
  }

  if (!partial && value.mileage === undefined) value.mileage = 0;
  // Every field was checked by its rule above; TypeScript can't follow that loop, so say it here.
  return { value: value as Omit<Vehicle, 'id'> | VehiclePatch };
}

const isCost = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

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

function isIsoDateOrTimestamp(v: unknown): boolean {
  if (typeof v !== 'string') return false;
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

const taskRules = {
  title: (v) => (isNonEmptyString(v) ? null : 'title must be a non-empty string'),
  category: (v) => (isOneOf(TASK_CATEGORIES, v) ? null : `category must be one of: ${TASK_CATEGORIES.join(', ')}`),
  status: (v) => (isOneOf(TASK_STATUSES, v) ? null : `status must be one of: ${TASK_STATUSES.join(', ')}`),
  priority: (v) => (isOneOf(TASK_PRIORITIES, v) ? null : `priority must be one of: ${TASK_PRIORITIES.join(', ')}`),
  estimatedCost: (v) => (isCost(v) ? null : 'estimatedCost must be a number >= 0'),
  actualCost: (v) => (isCost(v) ? null : 'actualCost must be a number >= 0'),
  completedAt: (v) =>
    isIsoDateOrTimestamp(v) ? null : 'completedAt must be an ISO date (YYYY-MM-DD) or timestamp',
  mileageAtCompletion: (v) => (isCost(v) ? null : 'mileageAtCompletion must be a number >= 0'),
  notes: (v) => (typeof v === 'string' ? null : 'notes must be a string'),
} satisfies Record<string, Rule>;
type TaskField = keyof typeof taskRules;

const TASK_REQUIRED: TaskField[] = ['title', 'category'];
const TASK_CLEARABLE: TaskField[] = ['estimatedCost', 'actualCost', 'completedAt', 'mileageAtCompletion', 'notes'];

// Same contract as validateVehicle. On create, status defaults to planned and priority to medium.
// id and vehicleId are never taken from the body.
export function validateTask(body: unknown, options?: { partial?: false }): Result<Omit<Task, 'id' | 'vehicleId'>>;
export function validateTask(body: unknown, options: { partial: true }): Result<TaskPatch>;
export function validateTask(
  body: unknown,
  { partial = false }: { partial?: boolean } = {},
): Result<Omit<Task, 'id' | 'vehicleId'> | TaskPatch> {
  if (!isPlainObject(body)) return { error: 'Request body must be a JSON object' };

  const value: Record<string, unknown> = {};
  for (const field of Object.keys(taskRules) as TaskField[]) {
    if (body[field] === undefined) {
      if (!partial && TASK_REQUIRED.includes(field)) return { error: `${field} is required` };
      continue;
    }
    if (partial && body[field] === null && TASK_CLEARABLE.includes(field)) {
      value[field] = null;
      continue;
    }
    const error = taskRules[field](body[field]);
    if (error) return { error };
    value[field] = body[field];
  }

  if (!partial) {
    value.status ??= 'planned';
    value.priority ??= 'medium';
  }
  // Same as in validateVehicle: every field was checked by its rule.
  return { value: value as Omit<Task, 'id' | 'vehicleId'> | TaskPatch };
}

// A done task is the service history, so it must say when and at what mileage. Takes the whole task
// as it will be saved (on PATCH: existing task + patch). Returns an error message or null.
// Checks "is it there", not truthiness, so mileageAtCompletion 0 is fine. A null from the patch
// means the field is being removed, so it counts as missing (== null covers undefined and null).
export function checkDoneTask(task: Pick<TaskPatch, 'status' | 'completedAt' | 'mileageAtCompletion'>): string | null {
  if (task.status !== 'done') return null;
  for (const field of ['completedAt', 'mileageAtCompletion'] as const) {
    if (task[field] == null) return `${field} is required when status is done`;
  }
  return null;
}
