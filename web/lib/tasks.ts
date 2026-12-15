import { TASK_STATUSES } from './types.ts';
import type { Task, TaskStatus } from './types.ts';

export type TasksByStatus = Record<TaskStatus, Task[]>;

// Splits tasks into the three board columns. Keeps the order of the input inside a column.
export function groupTasksByStatus(tasks: Task[]): TasksByStatus {
  const groups: TasksByStatus = { planned: [], in_progress: [], done: [] };
  for (const task of tasks) {
    groups[task.status].push(task);
  }
  return groups;
}

// The statuses a task can be moved to: every other status, in column order.
// The flow planned -> in_progress -> done is not enforced, so any move is allowed.
export function nextStatuses(status: TaskStatus): TaskStatus[] {
  return TASK_STATUSES.filter((s) => s !== status);
}
