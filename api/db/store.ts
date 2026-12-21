import { randomUUID } from 'node:crypto';
import type { Task, TaskPatch, Vehicle, VehiclePatch } from '../types.ts';

export type Store = ReturnType<typeof createStore>;

export function createStore() {
  const vehicles = new Map<string, Vehicle>();
  const tasks = new Map<string, Task>(); // taskId -> task

  const copy = <T extends object>(obj: T): T => ({ ...obj });

  // Merges a patch into a stored object. A null in the patch means "remove this field", so a
  // stored object never holds null. The fixed fields (id, vehicleId) always win, even over a null.
  // Validation (which fields may be null) is the routes' job.
  function applyPatch(target: object, patch: object, fixed: object) {
    Object.assign(target, patch, fixed);
    for (const [field, value] of Object.entries(patch)) {
      if (value === null && !(field in fixed)) delete (target as Record<string, unknown>)[field];
    }
  }

  function findTask(vehicleId: string, taskId: string): Task | null {
    const task = tasks.get(taskId);
    return task && task.vehicleId === vehicleId ? task : null;
  }

  // A done task is service history. If it was done at a higher mileage than the vehicle shows, the
  // vehicle has been driven that far, so raise it. Never lowers (past records are allowed), and never
  // writes a non-number. Done here, not in the routes, so a task and its vehicle can't get out of step.
  function raiseVehicleMileage(task: Task) {
    if (task.status !== 'done') return;
    const { mileageAtCompletion } = task;
    if (typeof mileageAtCompletion !== 'number' || !Number.isFinite(mileageAtCompletion)) return;
    const vehicle = vehicles.get(task.vehicleId);
    if (vehicle && !(vehicle.mileage >= mileageAtCompletion)) vehicle.mileage = mileageAtCompletion;
  }

  return {
    // data is a validated body with the defaults filled in (mileage).
    async createVehicle(data: Omit<Vehicle, 'id'>): Promise<Vehicle> {
      const vehicle = { ...data, id: randomUUID() };
      vehicles.set(vehicle.id, vehicle);
      return copy(vehicle);
    },

    async listVehicles(): Promise<Vehicle[]> {
      return [...vehicles.values()].map(copy);
    },

    async getVehicle(id: string): Promise<Vehicle | null> {
      const vehicle = vehicles.get(id);
      return vehicle ? copy(vehicle) : null;
    },

    async updateVehicle(id: string, patch: VehiclePatch): Promise<Vehicle | null> {
      const vehicle = vehicles.get(id);
      if (!vehicle) return null;
      applyPatch(vehicle, patch, { id });
      return copy(vehicle);
    },

    async deleteVehicle(id: string): Promise<boolean> {
      if (!vehicles.delete(id)) return false;
      for (const [taskId, task] of tasks) {
        if (task.vehicleId === id) tasks.delete(taskId);
      }
      return true;
    },

    // data is a validated body with the defaults filled in (status, priority).
    async createTask(vehicleId: string, data: Omit<Task, 'id' | 'vehicleId'>): Promise<Task | null> {
      if (!vehicles.has(vehicleId)) return null;
      const task = { ...data, id: randomUUID(), vehicleId };
      tasks.set(task.id, task);
      raiseVehicleMileage(task);
      return copy(task);
    },

    async listTasks(vehicleId: string): Promise<Task[] | null> {
      if (!vehicles.has(vehicleId)) return null;
      return [...tasks.values()].filter((t) => t.vehicleId === vehicleId).map(copy);
    },

    async getTask(vehicleId: string, taskId: string): Promise<Task | null> {
      const task = findTask(vehicleId, taskId);
      return task ? copy(task) : null;
    },

    async updateTask(vehicleId: string, taskId: string, patch: TaskPatch): Promise<Task | null> {
      const task = findTask(vehicleId, taskId);
      if (!task) return null;
      applyPatch(task, patch, { id: taskId, vehicleId });
      raiseVehicleMileage(task);
      return copy(task);
    },

    async deleteTask(vehicleId: string, taskId: string): Promise<boolean> {
      return findTask(vehicleId, taskId) ? tasks.delete(taskId) : false;
    },
  };
}
