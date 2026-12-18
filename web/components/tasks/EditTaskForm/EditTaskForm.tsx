'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { updateTask } from '@/lib/api';
import { clearableText, dateInputValue, parseClearableNumber } from '@/lib/forms';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '@/lib/types';
import type { Task, TaskPatch } from '@/lib/types';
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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // A date input only holds YYYY-MM-DD. completedAt may be a full timestamp (sent to the API
  // directly), so it is only sent when the date was changed; otherwise the time would be lost.
  const completedDate = dateInputValue(task.completedAt);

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
      <TaskFields task={task} fieldClassName={styles.field} />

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
