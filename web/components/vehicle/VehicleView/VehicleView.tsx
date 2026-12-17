'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { deleteVehicle, getSummary, getVehicle, listTasks } from '../../../lib/api.ts';
import { deleteVehicleMessage } from '../../../lib/tasks.ts';
import type { Summary, Task, Vehicle } from '../../../lib/types.ts';
import AddTaskForm from '../../tasks/AddTaskForm/AddTaskForm.tsx';
import ConfirmDelete from '../../shared/ConfirmDelete/ConfirmDelete.tsx';
import EditVehicleForm from '../EditVehicleForm/EditVehicleForm.tsx';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
import SummaryCard from '../SummaryCard/SummaryCard.tsx';
import TaskBoard from '../../tasks/TaskBoard/TaskBoard.tsx';
import VehicleDetails from '../VehicleDetails/VehicleDetails.tsx';
import styles from './VehicleView.module.css';

interface VehicleData {
  vehicle: Vehicle;
  summary: Summary;
  tasks: Task[];
}

// Under the details: the Edit/Delete buttons, or the edit form, or the delete confirmation.
type Mode = 'buttons' | 'edit' | 'delete';

// Loads the vehicle, its summary and its tasks together in the browser.
// An unknown id is a 404 from the API, and its "Vehicle not found" message is shown.
export default function VehicleView({ id }: { id: string }) {
  const router = useRouter();
  const [data, setData] = useState<VehicleData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>('buttons');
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
          {mode === 'edit' ? (
            <EditVehicleForm
              vehicle={data.vehicle}
              onCancel={() => setMode('buttons')}
              onSaved={() => {
                setMode('buttons');
                handleChanged();
              }}
            />
          ) : (
            <VehicleDetails vehicle={data.vehicle} />
          )}
          {mode === 'buttons' && (
            <div className={styles.actions}>
              <button type="button" onClick={() => setMode('edit')}>
                Edit vehicle
              </button>
              <button type="button" onClick={() => setMode('delete')}>
                Delete vehicle
              </button>
            </div>
          )}
          {mode === 'delete' && (
            <div className={styles.confirm}>
              {/* The count comes from the tasks already loaded on this page. */}
              <ConfirmDelete
                message={`Delete "${data.vehicle.name}"? ${deleteVehicleMessage(data.tasks.length)}`}
                onCancel={() => setMode('buttons')}
                onConfirm={async () => {
                  await deleteVehicle(id);
                  // Back to the garage; "Deleting…" stays until the page changes.
                  router.push('/');
                }}
              />
            </div>
          )}
          <SummaryCard summary={data.summary} />
          <TaskBoard tasks={data.tasks} vehicleMileage={data.vehicle.mileage} onChanged={handleChanged} />
          <AddTaskForm vehicleId={id} onCreated={handleChanged} />
        </>
      )}
    </>
  );
}
