import { formatMileage, formatMoney } from '@/lib/format';
import { CATEGORY_LABELS, PRIORITY_LABELS } from '@/lib/labels';
import type { Task } from '@/lib/types';
import TaskActions from '@/components/tasks/TaskActions/TaskActions';
import styles from './TaskCard.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
}

// Optional fields are shown only when the task has them (0 counts).
// The buttons and forms are in TaskActions, so this part stays on the server.
export default function TaskCard({ task, vehicleMileage }: Props) {
  return (
    <article className={styles.card}>
      <h3 className={styles.title}>{task.title}</h3>
      <p className={styles.meta}>
        {CATEGORY_LABELS[task.category]} · {PRIORITY_LABELS[task.priority]} priority
      </p>
      {task.estimatedCost !== undefined && <p>Estimated: {formatMoney(task.estimatedCost)}</p>}
      {task.actualCost !== undefined && <p>Actual: {formatMoney(task.actualCost)}</p>}
      {task.completedAt !== undefined && <p>Completed: {task.completedAt.slice(0, 10)}</p>}
      {task.mileageAtCompletion !== undefined && <p>At: {formatMileage(task.mileageAtCompletion)}</p>}
      {task.notes && <p className={styles.notes}>{task.notes}</p>}

      <TaskActions task={task} vehicleMileage={vehicleMileage} />
    </article>
  );
}
