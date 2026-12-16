'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { updateTask } from '../lib/api.ts';
import { toIsoDate } from '../lib/format.ts';
import { parseOptionalNumber } from '../lib/forms.ts';
import type { Task } from '../lib/types.ts';
import ErrorMessage from './ErrorMessage.tsx';
import styles from './DoneForm.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
  onSaved: () => void;
  onCancel: () => void;
}

export default function DoneForm({ task, vehicleMileage, onSaved, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');

    setSaving(true);
    setError(null);
    try {
      await updateTask(task.vehicleId, task.id, {
        status: 'done',
        // Both are always sent, even when empty, so the API rejects them. A task that was done
        // before still has old values, and leaving a field out would silently reuse them.
        completedAt: text('completedAt'),
        mileageAtCompletion: parseOptionalNumber(text('mileageAtCompletion')) ?? Number.NaN,
        actualCost: parseOptionalNumber(text('actualCost')),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        Completed on
        <input name="completedAt" type="date" defaultValue={toIsoDate(new Date())} />
      </label>
      <label className={styles.field}>
        Mileage, km
        <input name="mileageAtCompletion" type="text" inputMode="decimal" defaultValue={vehicleMileage} />
      </label>
      <label className={styles.field}>
        Actual cost, ₴ (optional)
        {/* Shows a cost the task already has, because an empty field does not remove it. */}
        <input name="actualCost" type="text" inputMode="decimal" defaultValue={task.actualCost ?? ''} />
      </label>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save as done'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
