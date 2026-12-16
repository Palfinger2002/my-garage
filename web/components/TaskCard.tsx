import { formatMileage, formatMoney } from '../lib/format.ts';
import type { Task } from '../lib/types.ts';
import styles from './TaskCard.module.css';

// Read-only for now. Optional fields are shown only when the task has them (0 counts).
export default function TaskCard({ task }: { task: Task }) {
  return (
    <article className={styles.card}>
      <h3 className={styles.title}>{task.title}</h3>
      <p className={styles.meta}>
        {task.category} · {task.priority} priority
      </p>
      {task.estimatedCost !== undefined && <p>Estimated: {formatMoney(task.estimatedCost)}</p>}
      {task.actualCost !== undefined && <p>Actual: {formatMoney(task.actualCost)}</p>}
      {task.completedAt !== undefined && <p>Completed: {task.completedAt.slice(0, 10)}</p>}
      {task.mileageAtCompletion !== undefined && <p>At: {formatMileage(task.mileageAtCompletion)}</p>}
      {task.notes && <p className={styles.notes}>{task.notes}</p>}
    </article>
  );
}
