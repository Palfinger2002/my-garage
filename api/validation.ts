import {
  mileageCorrectionSchema,
  newTaskSchema,
  newVehicleSchema,
  taskPatchSchema,
  vehiclePatchSchema,
} from '@my-garage/shared';
import type { MileageCorrection, Task, TaskPatch, Vehicle, VehiclePatch } from './types.ts';

// The field rules and their error texts are in shared/schemas.ts.

// Either the validated value or an error message, never both.
type Result<T> = { value: T; error?: undefined } | { error: string; value?: undefined };

// The part of Zod's safeParse result that is used here.
type Parsed<T> = { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };

// The API reports one error at a time: the first one, in the field order of the schema.
function toResult<T>(parsed: Parsed<T>): Result<T> {
  return parsed.success ? { value: parsed.data } : { error: parsed.error.issues[0].message };
}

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
  return partial ? toResult(vehiclePatchSchema.safeParse(body)) : toResult(newVehicleSchema.safeParse(body));
}

// The mileage is required here, unlike in a vehicle PATCH.
export function validateMileageCorrection(body: unknown): Result<MileageCorrection> {
  return toResult(mileageCorrectionSchema.safeParse(body));
}

// Same contract as validateVehicle. On create, status defaults to planned and priority to medium.
// id and vehicleId are never taken from the body.
export function validateTask(body: unknown, options?: { partial?: false }): Result<Omit<Task, 'id' | 'vehicleId'>>;
export function validateTask(body: unknown, options: { partial: true }): Result<TaskPatch>;
export function validateTask(
  body: unknown,
  { partial = false }: { partial?: boolean } = {},
): Result<Omit<Task, 'id' | 'vehicleId'> | TaskPatch> {
  return partial ? toResult(taskPatchSchema.safeParse(body)) : toResult(newTaskSchema.safeParse(body));
}
