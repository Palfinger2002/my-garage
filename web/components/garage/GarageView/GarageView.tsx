'use client';

import { useEffect, useState } from 'react';
import { listVehicles } from '../../../lib/api.ts';
import type { Vehicle } from '../../../lib/types.ts';
import AddVehicleForm from '../AddVehicleForm/AddVehicleForm.tsx';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
import VehicleList from '../VehicleList/VehicleList.tsx';

// Loads the vehicles in the browser (a relative /api URL only works there) and shows the list
// with the add form.
export default function GarageView() {
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Changing this number loads the list again.
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    listVehicles()
      .then((list) => {
        if (!cancelled) setVehicles(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Something went wrong');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  // A successful add means the API works, so an old load error no longer applies.
  function handleCreated() {
    setError(null);
    setReloadCount((count) => count + 1);
  }

  return (
    <>
      <ErrorMessage message={error} />
      {vehicles === null && !error && <p>Loading…</p>}
      {vehicles !== null && <VehicleList vehicles={vehicles} />}
      <AddVehicleForm onCreated={handleCreated} />
    </>
  );
}
