import type { Store } from '../db/store.ts';
import type { Task, TaskPatch } from '../types.ts';
import { validateTask } from '../validation.ts';
import { NotFoundError, RuleError } from './errors.ts';

export type TaskService = ReturnType<typeof createTaskService>;

const VEHICLE_NOT_FOUND = 'Vehicle not found';
const TASK_NOT_FOUND = 'Task not found';

// A done task is the service history, so it must say when and at what mileage. Takes the whole task
// as it will be saved (on update: saved task + patch).
// Checks "is it there", not truthiness, so mileageAtCompletion 0 is fine. A null from the patch
// means the field is being removed, so it counts as missing (== null covers undefined and null).
function checkDoneTask(task: Pick<TaskPatch, 'status' | 'completedAt' | 'mileageAtCompletion'>): void {
  if (task.status !== 'done') return;
  for (const field of ['completedAt', 'mileageAtCompletion'] as const) {
    if (task[field] == null) throw new RuleError(`${field} is required when status is done`);
  }
}

// The rules for tasks. body is what the client sent, not checked yet.
// Throws NotFoundError or RuleError (see errors.ts).
// Saving a done task also raises the vehicle's mileage: the store does that, in the same transaction.
export function createTaskService(store: Store) {
  return {
    async create(vehicleId: string, body: unknown): Promise<Task> {
      const { value, error } = validateTask(body);
      if (error !== undefined) throw new RuleError(error);
      // Needs only the body, so it doesn't have to run under the lock.
      checkDoneTask(value);
      const task = await store.createTask(vehicleId, value);
      if (!task) throw new NotFoundError(VEHICLE_NOT_FOUND);
      return task;
    },

    async list(vehicleId: string): Promise<Task[]> {
      const tasks = await store.listTasks(vehicleId);
      if (!tasks) throw new NotFoundError(VEHICLE_NOT_FOUND);
      return tasks;
    },

    async get(vehicleId: string, taskId: string): Promise<Task> {
      const task = await store.getTask(vehicleId, taskId);
      if (!task) throw new NotFoundError(TASK_NOT_FOUND);
      return task;
    },

    async update(vehicleId: string, taskId: string, body: unknown): Promise<Task> {
      // Before the body: an unknown task is "not found" even when the body is invalid.
      if (!(await store.getTask(vehicleId, taskId))) throw new NotFoundError(TASK_NOT_FOUND);
      const { value, error } = validateTask(body, { partial: true });
      if (error !== undefined) throw new RuleError(error);
      // The store runs the check under the lock: another request can save after the read above.
      const updated = await store.updateTask(vehicleId, taskId, value, (current) =>
        checkDoneTask({ ...current, ...value }),
      );
      // null: deleted after the check above.
      if (!updated) throw new NotFoundError(TASK_NOT_FOUND);
      return updated;
    },

    async remove(vehicleId: string, taskId: string): Promise<void> {
      if (!(await store.deleteTask(vehicleId, taskId))) throw new NotFoundError(TASK_NOT_FOUND);
    },
  };
}
