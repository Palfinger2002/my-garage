import { notFound } from 'next/navigation';
import { ApiError, getVehicle } from '@/lib/api';
import type { Vehicle } from '@/lib/types';

// Used by the layout and the page. Next.js merges the same GET in one render into one request.
export async function getVehicleOr404(id: string): Promise<Vehicle> {
  try {
    return await getVehicle(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
}
