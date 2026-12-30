import { clearableText, parseClearableNumber, parseOptionalNumber } from './forms.ts';
import { TASK_CATEGORIES, TASK_PRIORITIES, VEHICLE_TYPES } from './types.ts';
import type { MileageCorrection, NewTask, NewVehicle, TaskPatch, VehiclePatch } from './types.ts';

// Build the API request bodies from the submitted forms. The Server Actions use them.
// Add forms (POST) leave an empty optional field out. Edit forms (PATCH) send it as null, which
// removes it. Everything else is left to the API to check.

function text(data: FormData, name: string): string {
  return String(data.get(name) ?? '');
}

function requiredMileage(data: FormData): number {
  const mileage = parseClearableNumber(text(data, 'mileage'), 'Mileage');
  if (mileage === null) throw new Error('Mileage is required');
  return mileage;
}

export function newVehicleFrom(data: FormData): NewVehicle {
  return {
    type: VEHICLE_TYPES.find((t) => t === text(data, 'type')) ?? VEHICLE_TYPES[0],
    name: text(data, 'name'),
    make: text(data, 'make'),
    model: text(data, 'model'),
    year: parseOptionalNumber(text(data, 'year')),
    mileage: parseOptionalNumber(text(data, 'mileage')),
  };
}

export function vehiclePatchFrom(data: FormData): VehiclePatch {
  return {
    type: VEHICLE_TYPES.find((t) => t === text(data, 'type')),
    name: text(data, 'name'),
    make: text(data, 'make'),
    model: text(data, 'model'),
    year: parseClearableNumber(text(data, 'year'), 'Year'),
    mileage: requiredMileage(data),
  };
}

export function mileageCorrectionFrom(data: FormData): MileageCorrection {
  return { mileage: requiredMileage(data) };
}

export function newTaskFrom(data: FormData): NewTask {
  return {
    title: text(data, 'title'),
    category: TASK_CATEGORIES.find((c) => c === text(data, 'category')) ?? TASK_CATEGORIES[0],
    priority: TASK_PRIORITIES.find((p) => p === text(data, 'priority')) ?? 'medium',
    estimatedCost: parseOptionalNumber(text(data, 'estimatedCost')),
    notes: text(data, 'notes').trim() || undefined,
  };
}

// shownDate is the date the form was opened with. completedAt may be a full timestamp, but a date
// input holds only YYYY-MM-DD, so an unchanged date is left out; otherwise the time would be lost.
export function taskPatchFrom(data: FormData, shownDate: string): TaskPatch {
  const completedAt = text(data, 'completedAt');
  return {
    title: text(data, 'title'),
    category: TASK_CATEGORIES.find((c) => c === text(data, 'category')),
    priority: TASK_PRIORITIES.find((p) => p === text(data, 'priority')),
    estimatedCost: parseClearableNumber(text(data, 'estimatedCost'), 'Estimated cost'),
    actualCost: parseClearableNumber(text(data, 'actualCost'), 'Actual cost'),
    completedAt: completedAt === shownDate ? undefined : clearableText(completedAt),
    mileageAtCompletion: parseClearableNumber(text(data, 'mileageAtCompletion'), 'Mileage'),
    notes: clearableText(text(data, 'notes')),
  };
}

// Every field is sent, an empty one as null. For the date and the mileage the API then says they are
// required; leaving them out would silently reuse old values of a task that was done before.
export function donePatchFrom(data: FormData): TaskPatch {
  return {
    status: 'done',
    completedAt: clearableText(text(data, 'completedAt')),
    mileageAtCompletion: parseClearableNumber(text(data, 'mileageAtCompletion'), 'Mileage'),
    actualCost: parseClearableNumber(text(data, 'actualCost'), 'Actual cost'),
  };
}
