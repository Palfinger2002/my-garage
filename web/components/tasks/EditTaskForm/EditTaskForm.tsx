'use client';

import type { FormEvent } from 'react';
import { editTask } from '@/actions/tasks';
import { dateInputValue } from '@/lib/forms';
import type { Task } from '@/lib/types';
import { useServerAction } from '@/lib/useServerAction';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import TaskFields from '@/components/tasks/TaskFields/TaskFields';
// The compact form style for forms inside a task card (shared with the done form).
import styles from '@/components/shared/forms/cardForm.module.css';

interface Props {
  task: Task;
  onSaved: () => void;
  onCancel: () => void;
}

// Prefilled with the task. Every field is sent; an empty optional field is sent as null, which
// removes it. The status is not here: the move buttons change it. The API checks the rest
// (for example, a done task can't lose its date or mileage) and its message is shown.
export default function EditTaskForm({ task, onSaved, onCancel }: Props) {
  const { error, pending, run } = useServerAction();

  // onSubmit, not <form action>: React would clear the form even when the API says no.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    // The date the form shows, so the action can tell whether it was changed.
    run(() => editTask(task.vehicleId, task.id, dateInputValue(task.completedAt), data), onSaved);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <TaskFields task={task} fieldClassName={styles.field} />

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </button>
      </div>
    </form>
  );
}
