'use client';

import { useState } from 'react';
import { moveTask, removeTask } from '@/actions/tasks';
import { STATUS_LABELS } from '@/lib/labels';
import { nextStatuses } from '@/lib/tasks';
import type { Task, TaskStatus } from '@/lib/types';
import { useServerAction } from '@/lib/useServerAction';
import ConfirmDelete from '@/components/shared/ConfirmDelete/ConfirmDelete';
import DoneForm from '@/components/tasks/DoneForm/DoneForm';
import EditTaskForm from '@/components/tasks/EditTaskForm/EditTaskForm';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import styles from './TaskActions.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
}

// What the bottom of the card shows: the buttons, or one form at a time.
type Mode = 'buttons' | 'done' | 'edit' | 'delete';

// "Done" needs a date and a mileage, so it opens a form; the other moves are saved at once.
// Edit opens a prefilled form; Delete asks on the card first.
export default function TaskActions({ task, vehicleMileage }: Props) {
  const [mode, setMode] = useState<Mode>('buttons');
  const { error, pending, run, clearError } = useServerAction();
  // The status of the last move. Its button says "Saving…" while the move is pending.
  const [movingTo, setMovingTo] = useState<TaskStatus | null>(null);

  function open(next: Mode) {
    clearError();
    setMode(next);
  }

  // The Server Action has already updated the page's data; the card shows its buttons again.
  function handleSaved() {
    setMode('buttons');
  }

  function move(status: TaskStatus) {
    setMovingTo(status);
    run(() => moveTask(task.vehicleId, task.id, status));
  }

  return (
    <>
      <ErrorMessage message={error} />

      {mode === 'done' && (
        <DoneForm task={task} vehicleMileage={vehicleMileage} onCancel={() => setMode('buttons')} onSaved={handleSaved} />
      )}
      {mode === 'edit' && <EditTaskForm task={task} onCancel={() => setMode('buttons')} onSaved={handleSaved} />}
      {mode === 'delete' && (
        <ConfirmDelete
          message={`Delete "${task.title}"?`}
          onCancel={() => setMode('buttons')}
          // No setMode: the card keeps "Deleting…" until the updated page removes it.
          onConfirm={() => removeTask(task.vehicleId, task.id)}
        />
      )}
      {mode === 'buttons' && (
        <div className={styles.actions}>
          {nextStatuses(task.status).map((status) => {
            const saving = pending && movingTo === status;
            return (
              <button
                key={status}
                type="button"
                disabled={pending}
                aria-busy={saving}
                onClick={() => (status === 'done' ? open('done') : move(status))}
              >
                {saving ? 'Saving…' : `→ ${STATUS_LABELS[status]}`}
              </button>
            );
          })}
          <button type="button" disabled={pending} onClick={() => open('edit')}>
            Edit
          </button>
          <button type="button" className={styles.delete} disabled={pending} onClick={() => open('delete')}>
            Delete
          </button>
        </div>
      )}
    </>
  );
}
