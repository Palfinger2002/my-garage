'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { updateTask } from '../../../lib/api.ts';
import { clearableText, parseClearableNumber } from '../../../lib/forms.ts';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '../../../lib/types.ts';
import type { Task, TaskPatch } from '../../../lib/types.ts';
import ErrorMessage from '../../shared/ErrorMessage/ErrorMessage.tsx';
// The compact form style for forms inside a task card (shared with the done form).
import styles from '../../shared/forms/cardForm.module.css';

interface Props {
  task: Task;
  onSaved: () => void;
  onCancel: () => void;
}

// Prefilled with the task. Every field is sent; an empty optional field is sent as null, which
// removes it. The status is not here: the move buttons change it. The API checks the rest
// (for example, a done task can't lose its date or mileage) and its message is shown.
export default function EditTaskForm({ task, onSaved, onCancel }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A date input only holds YYYY-MM-DD. completedAt may be a full timestamp (sent to the API
  // directly), so it is only sent when the date was changed; otherwise the time would be lost.
  const completedDate = task.completedAt?.slice(0, 10) ?? '';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');

    setSaving(true);
    setError(null);
    try {
      const patch: TaskPatch = {
        title: text('title'),
        category: TASK_CATEGORIES.find((c) => c === text('category')) ?? task.category,
        priority: TASK_PRIORITIES.find((p) => p === text('priority')) ?? task.priority,
        estimatedCost: parseClearableNumber(text('estimatedCost'), 'Estimated cost'),
        actualCost: parseClearableNumber(text('actualCost'), 'Actual cost'),
        completedAt: text('completedAt') === completedDate ? undefined : clearableText(text('completedAt')),
        mileageAtCompletion: parseClearableNumber(text('mileageAtCompletion'), 'Mileage'),
        notes: clearableText(text('notes')),
      };
      await updateTask(task.vehicleId, task.id, patch);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className={styles.field}>
        Title
        <input name="title" type="text" defaultValue={task.title} />
      </label>
      <label className={styles.field}>
        Category
        <select name="category" defaultValue={task.category}>
          {TASK_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Priority
        <select name="priority" defaultValue={task.priority}>
          {TASK_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {priority}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        Estimated cost, ₴ (optional)
        <input name="estimatedCost" type="text" inputMode="decimal" defaultValue={task.estimatedCost ?? ''} />
      </label>
      <label className={styles.field}>
        Actual cost, ₴ (optional)
        <input name="actualCost" type="text" inputMode="decimal" defaultValue={task.actualCost ?? ''} />
      </label>
      <label className={styles.field}>
        Completed on (optional)
        <input name="completedAt" type="date" defaultValue={completedDate} />
      </label>
      <label className={styles.field}>
        Mileage at completion, km (optional)
        <input
          name="mileageAtCompletion"
          type="text"
          inputMode="decimal"
          defaultValue={task.mileageAtCompletion ?? ''}
        />
      </label>
      <label className={styles.field}>
        Notes (optional)
        <textarea name="notes" rows={3} defaultValue={task.notes ?? ''} />
      </label>

      <ErrorMessage message={error} />

      <div className={styles.buttons}>
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
