import { formatMileage, formatMoney } from '@/lib/format';
import { CATEGORY_LABELS, PRIORITY_LABELS } from '@/lib/labels';
import type { Task } from '@/lib/types';
import TaskActions from '@/components/tasks/TaskActions/TaskActions';
import styles from './TaskCard.module.css';

interface Props {
  task: Task;
  vehicleMileage: number;
}

// One row: the label on the left, the value on the right.
function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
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
      <dl className={styles.facts}>
        {task.estimatedCost !== undefined && <Fact label="Estimated" value={formatMoney(task.estimatedCost)} />}
        {task.actualCost !== undefined && <Fact label="Actual" value={formatMoney(task.actualCost)} />}
        {task.completedAt !== undefined && <Fact label="Completed" value={task.completedAt.slice(0, 10)} />}
        {task.mileageAtCompletion !== undefined && (
          <Fact label="Mileage" value={formatMileage(task.mileageAtCompletion)} />
        )}
      </dl>
      {task.notes && <p className={styles.notes}>{task.notes}</p>}

      <TaskActions task={task} vehicleMileage={vehicleMileage} />
    </article>
  );
}
