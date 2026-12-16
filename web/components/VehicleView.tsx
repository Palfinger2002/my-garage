'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSummary, getVehicle, listTasks } from '../lib/api.ts';
import type { Summary, Task, Vehicle } from '../lib/types.ts';
import AddTaskForm from './AddTaskForm.tsx';
import ErrorMessage from './ErrorMessage.tsx';
import SummaryCard from './SummaryCard.tsx';
import TaskBoard from './TaskBoard.tsx';
import VehicleDetails from './VehicleDetails.tsx';

interface VehicleData {
  vehicle: Vehicle;
  summary: Summary;
  tasks: Task[];
}

// Loads the vehicle, its summary and its tasks together in the browser.
// An unknown id is a 404 from the API, and its "Vehicle not found" message is shown.
export default function VehicleView({ id }: { id: string }) {
  const [data, setData] = useState<VehicleData | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Changing this number loads everything again.
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getVehicle(id), getSummary(id), listTasks(id)])
      .then(([vehicle, summary, tasks]) => {
        if (!cancelled) setData({ vehicle, summary, tasks });
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Something went wrong');
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadCount]);

  // After a successful save the API works, so an old load error no longer applies.
  // Reloading all three keeps the summary and the vehicle's mileage in step with the tasks.
  function handleChanged() {
    setError(null);
    setReloadCount((count) => count + 1);
  }

  return (
    <>
      <p>
        <Link href="/">← Back to the garage</Link>
      </p>
      <ErrorMessage message={error} />
      {data === null && !error && <p>Loading…</p>}
      {data !== null && (
        <>
          <VehicleDetails vehicle={data.vehicle} />
          <SummaryCard summary={data.summary} />
          <TaskBoard tasks={data.tasks} vehicleMileage={data.vehicle.mileage} onChanged={handleChanged} />
          <AddTaskForm vehicleId={id} onCreated={handleChanged} />
        </>
      )}
    </>
  );
}
