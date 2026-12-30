'use client';

import type { FormEvent } from 'react';
import { completeTask } from '@/actions/tasks';
import { toIsoDate } from '@/lib/format';
import type { Task } from '@/lib/types';
import { useServerAction } from '@/lib/useServerAction';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import styles from '@/components/shared/forms/cardForm.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
  onSaved: () => void;
  onCancel: () => void;
}

export default function DoneForm({ task, vehicleMileage, onSaved, onCancel }: Props) {
  const { error, pending, run } = useServerAction();

  // onSubmit, not <form action>: React would clear the form even when the API says no.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    run(() => completeTask(task.vehicleId, task.id, data), onSaved);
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
        Actual cost, UAH (optional)
        {/* Prefilled with the cost the task already has. Emptying it removes the cost. */}
        <input name="actualCost" type="text" inputMode="decimal" defaultValue={task.actualCost ?? ''} />
      </label>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save as done'}
        </button>
        <button type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}
