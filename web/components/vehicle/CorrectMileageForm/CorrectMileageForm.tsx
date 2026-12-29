'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { correctMileage } from '@/lib/api';
import { parseClearableNumber } from '@/lib/forms';
import type { Vehicle } from '@/lib/types';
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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);

    setSaving(true);
    setError(null);
    try {
      const mileage = parseClearableNumber(String(data.get('mileage') ?? ''), 'Mileage');
      if (mileage === null) throw new Error('Mileage is required');
      await correctMileage(vehicle.id, { mileage });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        Correct mileage, km
        <input name="mileage" type="text" inputMode="decimal" defaultValue={vehicle.mileage} />
      </label>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
