'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useState } from 'react';
import { deleteTask, updateTask } from '@/lib/api';
import { nextStatuses, STATUS_LABELS } from '@/lib/tasks';
import type { Task, TaskStatus } from '@/lib/types';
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
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('buttons');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function open(next: Mode) {
    setError(null);
    setMode(next);
  }

  // After a save the page's data is loaded again and the card shows its buttons.
  function handleDone() {
    setMode('buttons');
    router.refresh();
  }

  async function move(status: TaskStatus) {
    setSaving(true);
    setError(null);
    try {
      await updateTask(task.vehicleId, task.id, { status });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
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
            try {
              await deleteTask(task.vehicleId, task.id);
            } catch (err) {
              return { error: err instanceof Error ? err.message : 'Something went wrong' };
            }
            // No setMode: the card keeps "Deleting…" until the refresh removes it.
            startTransition(() => router.refresh());
            return { error: null };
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
    </>
  );
}
