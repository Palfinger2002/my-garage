'use client';

import type { FormEvent } from 'react';
import { addTask } from '@/actions/tasks';
import { useServerAction } from '@/lib/useServerAction';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import TaskFields from '@/components/tasks/TaskFields/TaskFields';
// The page form style (shared with the add vehicle form).
import styles from '@/components/shared/forms/pageForm.module.css';

// There is no status or actual cost here: a new task is always planned (the API's default), and
// the actual cost is entered when the task is moved to Done.
export default function AddTaskForm({ vehicleId }: { vehicleId: string }) {
  const { error, pending, run } = useServerAction();

  // onSubmit, not <form action>: React would clear the form even when the API says no.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(
      () => addTask(vehicleId, data),
      () => form.reset(),
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.heading}>Add a task</h2>

      <TaskFields fieldClassName={styles.field} />

      <ErrorMessage message={error} />

      <button type="submit" disabled={pending}>
        {pending ? 'Adding…' : 'Add task'}
      </button>
    </form>
  );
}
