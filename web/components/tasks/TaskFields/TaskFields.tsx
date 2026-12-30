import { dateInputValue } from '@/lib/forms';
import { CATEGORY_LABELS, PRIORITY_LABELS } from '@/lib/labels';
import { TASK_CATEGORIES, TASK_PRIORITIES } from '@/lib/types';
import type { Task } from '@/lib/types';

interface Props {
  // Without a task (add form): the add defaults and placeholders. With a task (edit form): every
  // field prefilled from it, plus actual cost, completion date and mileage.
  task?: Task;
  // The .field class of the form's own style (page form or card form).
  fieldClassName: string;
}

// The fields shared by the add and edit task forms. Only the inputs: each form reads them by name
// and builds its own request.
export default function TaskFields({ task, fieldClassName }: Props) {
  return (
    <>
      <label className={fieldClassName}>
        Title
        <input name="title" type="text" defaultValue={task?.title} placeholder={task ? undefined : 'Change oil'} />
      </label>
      <label className={fieldClassName}>
        Category
        <select name="category" defaultValue={task?.category ?? TASK_CATEGORIES[0]}>
          {TASK_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </select>
      </label>
      <label className={fieldClassName}>
        Priority
        <select name="priority" defaultValue={task?.priority ?? 'medium'}>
          {TASK_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>
              {PRIORITY_LABELS[priority]}
            </option>
          ))}
        </select>
      </label>
      <label className={fieldClassName}>
        Estimated cost, UAH (optional)
        {/* Text, not number: a number input can drop "12,5" before the form parses it. */}
        <input
          name="estimatedCost"
          type="text"
          inputMode="decimal"
          defaultValue={task ? (task.estimatedCost ?? '') : undefined}
          placeholder={task ? undefined : '80,00'}
        />
      </label>
      {task && (
        <>
          <label className={fieldClassName}>
            Actual cost, UAH (optional)
            <input name="actualCost" type="text" inputMode="decimal" defaultValue={task.actualCost ?? ''} />
          </label>
          <label className={fieldClassName}>
            Completed on (optional)
            <input name="completedAt" type="date" defaultValue={dateInputValue(task.completedAt)} />
          </label>
          <label className={fieldClassName}>
            Mileage at completion, km (optional)
            <input
              name="mileageAtCompletion"
              type="text"
              inputMode="decimal"
              defaultValue={task.mileageAtCompletion ?? ''}
            />
          </label>
        </>
      )}
      <label className={fieldClassName}>
        Notes (optional)
        <textarea name="notes" rows={3} defaultValue={task ? (task.notes ?? '') : undefined} />
      </label>
    </>
  );
}
