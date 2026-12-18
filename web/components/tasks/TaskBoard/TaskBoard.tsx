import { groupTasksByStatus, STATUS_LABELS } from '@/lib/tasks';
import { TASK_STATUSES } from '@/lib/types';
import type { Task } from '@/lib/types';
import TaskCard from '@/components/tasks/TaskCard/TaskCard';
import styles from './TaskBoard.module.css';

interface Props {
  tasks: Task[];
  vehicleMileage: number;
  onChanged: () => void;
}

export default function TaskBoard({ tasks, vehicleMileage, onChanged }: Props) {
  const groups = groupTasksByStatus(tasks);

  return (
    <div className={styles.board}>
      {TASK_STATUSES.map((status) => (
        <section key={status} className={styles.column}>
          <h2 className={styles.heading}>
            {STATUS_LABELS[status]} <span className={styles.count}>{groups[status].length}</span>
          </h2>
          {groups[status].length === 0 ? (
            <p className={styles.empty}>No tasks</p>
          ) : (
            <ul className={styles.list}>
              {groups[status].map((task) => (
                <li key={task.id}>
                  <TaskCard task={task} vehicleMileage={vehicleMileage} onChanged={onChanged} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
