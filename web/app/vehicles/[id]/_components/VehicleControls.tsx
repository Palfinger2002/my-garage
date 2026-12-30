'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import { removeVehicle } from '@/actions/vehicles';
import { deleteVehicleMessage } from '@/lib/tasks';
import type { Vehicle } from '@/lib/types';
import ConfirmDelete from '@/components/shared/ConfirmDelete/ConfirmDelete';
import CorrectMileageForm from '@/components/vehicle/CorrectMileageForm/CorrectMileageForm';
import EditVehicleForm from '@/components/vehicle/EditVehicleForm/EditVehicleForm';
import styles from './VehicleControls.module.css';

interface Props {
  vehicle: Vehicle;
  taskCount: number;
  // The vehicle details, rendered on the server. The edit form takes their place.
  children: ReactNode;
}

// Under the details: the buttons, or the edit form, or the mileage form, or the delete confirmation.
type Mode = 'buttons' | 'edit' | 'correct' | 'delete';

export default function VehicleControls({ vehicle, taskCount, children }: Props) {
  const [mode, setMode] = useState<Mode>('buttons');

  // The Server Action has already updated the page's data.
  function handleSaved() {
    setMode('buttons');
  }

  return (
    <>
      {mode === 'edit' ? (
        <EditVehicleForm vehicle={vehicle} onCancel={() => setMode('buttons')} onSaved={handleSaved} />
      ) : (
        children
      )}
      {mode === 'buttons' && (
        <div className={styles.actions}>
          <button type="button" onClick={() => setMode('edit')}>
            Edit vehicle
          </button>
          <button type="button" onClick={() => setMode('correct')}>
            Correct mileage
          </button>
          <button type="button" className={styles.delete} onClick={() => setMode('delete')}>
            Delete vehicle
          </button>
        </div>
      )}
      {mode === 'correct' && (
        <div className={styles.confirm}>
          <CorrectMileageForm vehicle={vehicle} onCancel={() => setMode('buttons')} onSaved={handleSaved} />
        </div>
      )}
      {mode === 'delete' && (
        <div className={styles.confirm}>
          <ConfirmDelete
            message={`Delete "${vehicle.name}"? ${deleteVehicleMessage(taskCount)}`}
            onCancel={() => setMode('buttons')}
            // On success the action opens the garage; "Deleting…" stays until then.
            onConfirm={() => removeVehicle(vehicle.id)}
          />
        </div>
      )}
    </>
  );
}
