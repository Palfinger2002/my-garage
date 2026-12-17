'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { updateVehicle } from '../../../lib/api.ts';
import { parseClearableNumber } from '../../../lib/forms.ts';
import { VEHICLE_TYPES } from '../../../lib/types.ts';
import type { Vehicle } from '../../../lib/types.ts';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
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

      <label className={styles.field}>
        Type
        <select name="type" defaultValue={vehicle.type}>
          {VEHICLE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Name
        <input name="name" type="text" defaultValue={vehicle.name} />
      </label>
      <label className={styles.field}>
        Make
        <input name="make" type="text" defaultValue={vehicle.make} />
      </label>
      <label className={styles.field}>
        Model
        <input name="model" type="text" defaultValue={vehicle.model} />
      </label>
      <label className={styles.field}>
        Year (optional)
        <input name="year" type="text" inputMode="numeric" defaultValue={vehicle.year ?? ''} />
      </label>
      <label className={styles.field}>
        Mileage, km
        <input name="mileage" type="text" inputMode="numeric" defaultValue={vehicle.mileage} />
      </label>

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
