'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { updateTask } from '../../../lib/api.ts';
import { toIsoDate } from '../../../lib/format.ts';
import { clearableText, parseClearableNumber } from '../../../lib/forms.ts';
import type { Task } from '../../../lib/types.ts';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
import styles from '../../shared/forms/cardForm.module.css';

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
        // Every field is sent. An empty one is sent as null, which removes it: for the date and the
        // mileage the API then says they are required (leaving them out would silently reuse old
        // values of a task that was done before), and an emptied actual cost is removed.
        // Text that is not a number throws here, so it can't turn into null and remove the field.
        completedAt: clearableText(text('completedAt')),
        mileageAtCompletion: parseClearableNumber(text('mileageAtCompletion'), 'Mileage'),
        actualCost: parseClearableNumber(text('actualCost'), 'Actual cost'),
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
        {/* Prefilled with the cost the task already has. Emptying it removes the cost. */}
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
