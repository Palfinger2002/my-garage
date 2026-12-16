'use client';

import { useState } from 'react';
import { updateTask } from '../lib/api.ts';
import { formatMileage, formatMoney } from '../lib/format.ts';
import { nextStatuses, STATUS_LABELS } from '../lib/tasks.ts';
import type { Task, TaskStatus } from '../lib/types.ts';
import DoneForm from './DoneForm.tsx';
import ErrorMessage from './ErrorMessage.tsx';
import styles from './TaskCard.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
  onChanged: () => void;
}

// Optional fields are shown only when the task has them (0 counts).
// "Done" needs a date and a mileage, so it opens a form; the other moves are saved at once.
export default function TaskCard({ task, vehicleMileage, onChanged }: Props) {
  const [showDoneForm, setShowDoneForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function move(status: TaskStatus) {
    setSaving(true);
    setError(null);
    try {
      await updateTask(task.vehicleId, task.id, { status });
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className={styles.card}>
      <h3 className={styles.title}>{task.title}</h3>
      <p className={styles.meta}>
        {task.category} · {task.priority} priority
      </p>
      {task.estimatedCost !== undefined && <p>Estimated: {formatMoney(task.estimatedCost)}</p>}
      {task.actualCost !== undefined && <p>Actual: {formatMoney(task.actualCost)}</p>}
      {task.completedAt !== undefined && <p>Completed: {task.completedAt.slice(0, 10)}</p>}
      {task.mileageAtCompletion !== undefined && <p>At: {formatMileage(task.mileageAtCompletion)}</p>}
      {task.notes && <p className={styles.notes}>{task.notes}</p>}

      <ErrorMessage message={error} />

      {showDoneForm ? (
        <DoneForm
          task={task}
          vehicleMileage={vehicleMileage}
          onCancel={() => setShowDoneForm(false)}
          onSaved={() => {
            setShowDoneForm(false);
            onChanged();
          }}
        />
      ) : (
        <div className={styles.actions}>
          {nextStatuses(task.status).map((status) => (
            <button
              key={status}
              type="button"
              disabled={saving}
              onClick={() => {
                if (status === 'done') {
                  setError(null);
                  setShowDoneForm(true);
                } else {
                  move(status);
                }
              }}
            >
              → {STATUS_LABELS[status]}
            </button>
          ))}
        </div>
      )}
    </article>
  );
}
