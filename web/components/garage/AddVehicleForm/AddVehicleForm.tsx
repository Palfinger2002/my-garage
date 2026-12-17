'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { createVehicle } from '../../../lib/api.ts';
import { parseOptionalNumber } from '../../../lib/forms.ts';
import { VEHICLE_TYPES } from '../../../lib/types.ts';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
import styles from '../../shared/forms/pageForm.module.css';

// The inputs are not marked "required" on purpose: the API validates, and its message is shown.
// The inputs are uncontrolled, so the form keeps what was typed when the API says no.
export default function AddVehicleForm({ onCreated }: { onCreated: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? '');

    setSaving(true);
    setError(null);
    try {
      await createVehicle({
        type: VEHICLE_TYPES.find((t) => t === text('type')) ?? VEHICLE_TYPES[0],
        name: text('name'),
        make: text('make'),
        model: text('model'),
        year: parseOptionalNumber(text('year')),
        mileage: parseOptionalNumber(text('mileage')),
      });
      form.reset();
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.heading}>Add a vehicle</h2>

      <label className={styles.field}>
        Type
        <select name="type" defaultValue={VEHICLE_TYPES[0]}>
          {VEHICLE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Name
        <input name="name" type="text" placeholder="Daily" />
      </label>
      <label className={styles.field}>
        Make
        <input name="make" type="text" placeholder="Toyota" />
      </label>
      <label className={styles.field}>
        Model
        <input name="model" type="text" placeholder="Corolla" />
      </label>
      <label className={styles.field}>
        Year (optional)
        <input name="year" type="number" placeholder="2015" />
      </label>
      <label className={styles.field}>
        Mileage, km (optional)
        <input name="mileage" type="number" placeholder="120000" />
      </label>

      <ErrorMessage message={error} />

      <button type="submit" disabled={saving}>
        {saving ? 'Adding…' : 'Add vehicle'}
      </button>
    </form>
  );
}
