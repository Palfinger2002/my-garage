'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { createTask } from '../../../lib/api.ts';
import { parseOptionalNumber } from '../../../lib/forms.ts';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../../../lib/types.ts';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
// The page form style (shared with the add vehicle form).
import styles from '../../shared/forms/pageForm.module.css';

// There is no status or actual cost here: a new task is always planned (the API's default), and
// the actual cost is entered when the task is moved to Done.
export default function AddTaskForm({ vehicleId, onCreated }: { vehicleId: string; onCreated: () => void }) {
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
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2 className={styles.heading}>Add a task</h2>

      <label className={styles.field}>
        Title
        <input name="title" type="text" placeholder="Change oil" />
      </label>
      <label className={styles.field}>
        Category
        <select name="category" defaultValue={TASK_CATEGORIES[0]}>
          {TASK_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Priority
        <select name="priority" defaultValue="medium">
          {TASK_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Estimated cost, ₴ (optional)
        {/* Text, not number: a number input can drop "12,5" before parseOptionalNumber sees it. */}
        <input name="estimatedCost" type="text" inputMode="decimal" placeholder="80,00" />
      </label>
      <label className={styles.field}>
        Notes (optional)
        <textarea name="notes" rows={3} />
      </label>

      <ErrorMessage message={error} />

      <button type="submit" disabled={saving}>
        {saving ? 'Adding…' : 'Add task'}
      </button>
    </form>
  );
}
