import { parseClearableNumber, parseOptionalNumber } from './forms.ts';
import { VEHICLE_TYPES } from './types.ts';
import type { MileageCorrection, NewVehicle, VehiclePatch } from './types.ts';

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
