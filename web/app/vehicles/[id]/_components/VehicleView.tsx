'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { deleteVehicle, getSummary, getVehicle, listTasks } from '@/lib/api';
import { deleteVehicleMessage } from '@/lib/tasks';
import type { Summary, Task, Vehicle } from '@/lib/types';
import AddTaskForm from '@/components/tasks/AddTaskForm/AddTaskForm';
import ConfirmDelete from '@/components/shared/ConfirmDelete/ConfirmDelete';
import CorrectMileageForm from '@/components/vehicle/CorrectMileageForm/CorrectMileageForm';
import EditVehicleForm from '@/components/vehicle/EditVehicleForm/EditVehicleForm';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import SummaryCard from '@/components/vehicle/SummaryCard/SummaryCard';
import TaskBoard from '@/components/tasks/TaskBoard/TaskBoard';
import VehicleDetails from '@/components/vehicle/VehicleDetails/VehicleDetails';
import styles from './VehicleView.module.css';

interface VehicleData {
  vehicle: Vehicle;
  summary: Summary;
  tasks: Task[];
}

// Under the details: the buttons, or the edit form, or the mileage form, or the delete confirmation.
type Mode = 'buttons' | 'edit' | 'correct' | 'delete';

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
              <button type="button" onClick={() => setMode('correct')}>
                Correct mileage
              </button>
              <button type="button" onClick={() => setMode('delete')}>
                Delete vehicle
              </button>
            </div>
          )}
          {mode === 'correct' && (
            <div className={styles.confirm}>
              <CorrectMileageForm
                vehicle={data.vehicle}
                onCancel={() => setMode('buttons')}
                onSaved={() => {
                  setMode('buttons');
                  handleChanged();
                }}
              />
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
