import { groupTasksByStatus } from '../lib/tasks.ts';
import { TASK_STATUSES } from '../lib/types.ts';
import type { Task, TaskStatus } from '../lib/types.ts';
import TaskCard from './TaskCard.tsx';
import styles from './TaskBoard.module.css';

const COLUMN_TITLES: Record<TaskStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  done: 'Done',
};

export default function TaskBoard({ tasks }: { tasks: Task[] }) {
  const groups = groupTasksByStatus(tasks);

  return (
    <div className={styles.board}>
      {TASK_STATUSES.map((status) => (
        <section key={status} className={styles.column}>
          <h2 className={styles.heading}>
            {COLUMN_TITLES[status]} <span className={styles.count}>{groups[status].length}</span>
          </h2>
          {groups[status].length === 0 ? (
            <p className={styles.empty}>No tasks</p>
          ) : (
            <ul className={styles.list}>
              {groups[status].map((task) => (
                <li key={task.id}>
                  <TaskCard task={task} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
