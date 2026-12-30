'use server';

import { redirect } from 'next/navigation';
import { correctMileage, createVehicle, deleteVehicle, updateVehicle } from '@/lib/api';
import { mileageCorrectionFrom, newVehicleFrom, vehiclePatchFrom } from '@/lib/requests';
import { runAction } from '@/lib/runAction';
import type { ActionResult } from '@/lib/runAction';

// Server Actions: the browser calls them, but they run on the Next.js server.

export async function addVehicle(data: FormData): Promise<ActionResult> {
  return runAction(() => createVehicle(newVehicleFrom(data)));
}

export async function editVehicle(id: string, data: FormData): Promise<ActionResult> {
  return runAction(() => updateVehicle(id, vehiclePatchFrom(data)), id);
}

export async function correctVehicleMileage(id: string, data: FormData): Promise<ActionResult> {
  return runAction(() => correctMileage(id, mileageCorrectionFrom(data)), id);
}

export async function removeVehicle(id: string): Promise<ActionResult> {
  const result = await runAction(() => deleteVehicle(id));
  if (result.error !== null) return result;
  // Outside runAction's try/catch: redirect works by throwing.
  redirect('/');
}
