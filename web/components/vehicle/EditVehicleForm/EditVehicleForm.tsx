'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { updateVehicle } from '@/lib/api';
import { parseClearableNumber } from '@/lib/forms';
import { VEHICLE_TYPES } from '@/lib/types';
import type { Vehicle } from '@/lib/types';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import VehicleFields from '@/components/vehicle/VehicleFields/VehicleFields';
import styles from './EditVehicleForm.module.css';

interface Props {
  vehicle: Vehicle;
  onSaved: () => void;
  onCancel: () => void;
}

// Prefilled with the vehicle. Every field is sent. An empty year is sent as null, which removes it.
// Mileage can't be removed, and the API rejects a lower one ("mileage can not decrease"); its
// message is shown. Year and mileage are text inputs, not number inputs: a number input turns
// text it can't read into "", which here would silently remove the year.
export default function EditVehicleForm({ vehicle, onSaved, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');

    setSaving(true);
    setError(null);
    try {
      const mileage = parseClearableNumber(text('mileage'), 'Mileage');
      if (mileage === null) throw new Error('Mileage is required');
      await updateVehicle(vehicle.id, {
        type: VEHICLE_TYPES.find((t) => t === text('type')) ?? vehicle.type,
        name: text('name'),
        make: text('make'),
        model: text('model'),
        year: parseClearableNumber(text('year'), 'Year'),
        mileage,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.heading}>Edit vehicle</h2>

      <VehicleFields vehicle={vehicle} fieldClassName={styles.field} />

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className={styles.secondary} onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
