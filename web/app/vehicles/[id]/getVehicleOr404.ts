import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ApiError, getVehicle } from '@/lib/api';
import type { Vehicle } from '@/lib/types';

// Used by the layout and the page. cache() makes it one request in one render: Next.js does not merge
// requests that have a time limit.
export const getVehicleOr404 = cache(async (id: string): Promise<Vehicle> => {
  try {
    return await getVehicle(id);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});
