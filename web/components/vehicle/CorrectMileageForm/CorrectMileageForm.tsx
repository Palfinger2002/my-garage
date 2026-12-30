'use client';

import type { FormEvent } from 'react';
import { correctVehicleMileage } from '@/actions/vehicles';
import type { Vehicle } from '@/lib/types';
import { useServerAction } from '@/lib/useServerAction';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import styles from '@/components/shared/forms/cardForm.module.css';

interface Props {
  vehicle: Vehicle;
  onSaved: () => void;
  onCancel: () => void;
}

// For fixing a mistyped mileage: unlike the edit form, it can lower it. The API refuses a value below
// the highest done task and names that value; its message is shown.
export default function CorrectMileageForm({ vehicle, onSaved, onCancel }: Props) {
  const { error, pending, run } = useServerAction();

  // onSubmit, not <form action>: React would clear the form even when the API says no.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(() => correctVehicleMileage(vehicle.id, data), onSaved);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        Correct mileage, km
        <input name="mileage" type="text" inputMode="decimal" defaultValue={vehicle.mileage} />
      </label>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}
