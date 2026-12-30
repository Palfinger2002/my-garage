'use client';

import type { FormEvent } from 'react';
import { addVehicle } from '@/actions/vehicles';
import { useServerAction } from '@/lib/useServerAction';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import VehicleFields from '@/components/vehicle/VehicleFields/VehicleFields';
import styles from '@/components/shared/forms/pageForm.module.css';

// The inputs are not marked "required" on purpose: the API validates, and its message is shown.
// The inputs are uncontrolled, so the form keeps what was typed when the API says no.
export default function AddVehicleForm() {
  const { error, pending, run } = useServerAction();

  // onSubmit, not <form action>: React would clear the form even when the API says no.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(
      () => addVehicle(data),
      () => form.reset(),
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.heading}>Add a vehicle</h2>

      <VehicleFields fieldClassName={styles.field} />

      <ErrorMessage message={error} />

      <button type="submit" disabled={pending}>
        {pending ? 'Adding…' : 'Add vehicle'}
      </button>
    </form>
  );
}
