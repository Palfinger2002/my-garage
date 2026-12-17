import { TASK_STATUSES } from './types.ts';
import type { Task, TaskStatus } from './types.ts';

export type TasksByStatus = Record<TaskStatus, Task[]>;

// Used for the column titles and the move buttons.
export const STATUS_LABELS: Record<TaskStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  done: 'Done',
};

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

// The confirmation text for deleting a vehicle: its tasks are deleted with it.
export function deleteVehicleMessage(taskCount: number): string {
  if (taskCount === 0) return 'This vehicle has no tasks.';
  return `Its ${taskCount} ${taskCount === 1 ? 'task' : 'tasks'} will be deleted too.`;
}
