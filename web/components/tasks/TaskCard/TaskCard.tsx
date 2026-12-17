'use client';

import { useState } from 'react';
import { deleteTask, updateTask } from '../../../lib/api.ts';
import { formatMileage, formatMoney } from '../../../lib/format.ts';
import { nextStatuses, STATUS_LABELS } from '../../../lib/tasks.ts';
import type { Task, TaskStatus } from '../../../lib/types.ts';
import ConfirmDelete from '../../shared/ConfirmDelete/ConfirmDelete.tsx';
import DoneForm from '../DoneForm/DoneForm.tsx';
import EditTaskForm from '../EditTaskForm/EditTaskForm.tsx';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
import styles from './TaskCard.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
  onChanged: () => void;
}

// What the bottom of the card shows: the buttons, or one form at a time.
type Mode = 'buttons' | 'done' | 'edit' | 'delete';

// Optional fields are shown only when the task has them (0 counts).
// "Done" needs a date and a mileage, so it opens a form; the other moves are saved at once.
// Edit opens a prefilled form; Delete asks on the card first.
export default function TaskCard({ task, vehicleMileage, onChanged }: Props) {
  const [mode, setMode] = useState<Mode>('buttons');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function open(next: Mode) {
    setError(null);
    setMode(next);
  }

  // After a save the board reloads and the card shows its buttons again.
  function handleDone() {
    setMode('buttons');
    onChanged();
  }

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

      {mode === 'done' && (
        <DoneForm task={task} vehicleMileage={vehicleMileage} onCancel={() => setMode('buttons')} onSaved={handleDone} />
      )}
      {mode === 'edit' && <EditTaskForm task={task} onCancel={() => setMode('buttons')} onSaved={handleDone} />}
      {mode === 'delete' && (
        <ConfirmDelete
          message={`Delete "${task.title}"?`}
          onCancel={() => setMode('buttons')}
          onConfirm={async () => {
            await deleteTask(task.vehicleId, task.id);
            // No setMode: the card keeps "Deleting…" until the reload removes it.
            onChanged();
          }}
        />
      )}
      {mode === 'buttons' && (
        <div className={styles.actions}>
          {nextStatuses(task.status).map((status) => (
            <button
              key={status}
              type="button"
              disabled={saving}
              onClick={() => (status === 'done' ? open('done') : move(status))}
            >
              → {STATUS_LABELS[status]}
            </button>
          ))}
          <button type="button" disabled={saving} onClick={() => open('edit')}>
            Edit
          </button>
          <button type="button" disabled={saving} onClick={() => open('delete')}>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}
