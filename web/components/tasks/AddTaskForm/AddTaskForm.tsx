'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createTask } from '@/lib/api';
import { parseOptionalNumber } from '@/lib/forms';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '@/lib/types';
import ErrorMessage from '@/components/shared/ErrorMessage/ErrorMessage';
import TaskFields from '@/components/tasks/TaskFields/TaskFields';
// The page form style (shared with the add vehicle form).
import styles from '@/components/shared/forms/pageForm.module.css';

// There is no status or actual cost here: a new task is always planned (the API's default), and
// the actual cost is entered when the task is moved to Done.
export default function AddTaskForm({ vehicleId }: { vehicleId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? '');

    setSaving(true);
    setError(null);
    try {
      await createTask(vehicleId, {
        title: text('title'),
        category: TASK_CATEGORIES.find((c) => c === text('category')) ?? TASK_CATEGORIES[0],
        priority: TASK_PRIORITIES.find((p) => p === text('priority')) ?? 'medium',
        estimatedCost: parseOptionalNumber(text('estimatedCost')),
        notes: text('notes').trim() || undefined,
      });
      form.reset();
      // Loads the page's data on the server again.
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.heading}>Add a task</h2>

      <TaskFields fieldClassName={styles.field} />

      <ErrorMessage message={error} />

      <button type="submit" disabled={saving}>
        {saving ? 'Adding…' : 'Add task'}
      </button>
    </form>
  );
}
