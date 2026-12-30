import type { Store } from '../db/store.ts';
import type { Summary, Task, Vehicle } from '../types.ts';
import { validateMileageCorrection, validateVehicle } from '../validation.ts';
import { NotFoundError, RuleError } from './errors.ts';

export type VehicleService = ReturnType<typeof createVehicleService>;

const VEHICLE_NOT_FOUND = 'Vehicle not found';

// A vehicle's mileage can't decrease. next is undefined when the change doesn't touch it.
function checkMileage(current: number, next: number | undefined): void {
  if (next !== undefined && next < current) throw new RuleError(`mileage can not decrease (current: ${current})`);
}

// A correction may lower the mileage, but not below the service history. highest is null when the
// vehicle has no done tasks.
function checkCorrection(highest: number | null, next: number): void {
  if (highest !== null && next < highest) {
    throw new RuleError(`mileage can not be lower than ${highest}, the highest mileage of a done task`);
  }
}

// Money totals are rounded to 2 decimals, so 0.1 + 0.2 reports 0.3. Only the total is rounded.
// A task without that cost counts as 0.
const sumCost = (tasks: Task[], field: 'actualCost' | 'estimatedCost'): number =>
  Math.round(tasks.reduce((total, task) => total + (task[field] ?? 0), 0) * 100) / 100;

// The rules for vehicles. body is what the client sent, not checked yet.
// Throws NotFoundError or RuleError (see errors.ts).
export function createVehicleService(store: Store) {
  return {
    async create(body: unknown): Promise<Vehicle> {
      const { value, error } = validateVehicle(body);
      if (error !== undefined) throw new RuleError(error);
      return store.createVehicle(value);
    },

    async list(): Promise<Vehicle[]> {
      return store.listVehicles();
    },

    async get(id: string): Promise<Vehicle> {
      const vehicle = await store.getVehicle(id);
      if (!vehicle) throw new NotFoundError(VEHICLE_NOT_FOUND);
      return vehicle;
    },

    async summary(id: string): Promise<Summary> {
      const tasks = await store.listTasks(id);
      if (!tasks) throw new NotFoundError(VEHICLE_NOT_FOUND);
      return {
        spent: sumCost(tasks.filter((t) => t.status === 'done'), 'actualCost'),
        planned: sumCost(tasks.filter((t) => t.status !== 'done'), 'estimatedCost'),
      };
    },

    async update(id: string, body: unknown): Promise<Vehicle> {
      // Before the body: an unknown vehicle is "not found" even when the body is invalid.
      if (!(await store.getVehicle(id))) throw new NotFoundError(VEHICLE_NOT_FOUND);
      const { value, error } = validateVehicle(body, { partial: true });
      if (error !== undefined) throw new RuleError(error);
      // The store runs the check under the lock: another request can save after the read above.
      const updated = await store.updateVehicle(id, value, (current) => checkMileage(current.mileage, value.mileage));
      // null: deleted after the check above.
      if (!updated) throw new NotFoundError(VEHICLE_NOT_FOUND);
      return updated;
    },

    // For fixing a mistake: the only way to lower the mileage.
    async correctMileage(id: string, body: unknown): Promise<Vehicle> {
      // Before the body, as in update.
      if (!(await store.getVehicle(id))) throw new NotFoundError(VEHICLE_NOT_FOUND);
      const { value, error } = validateMileageCorrection(body);
      if (error !== undefined) throw new RuleError(error);
      // The store runs the check under the lock, with the tasks as they are at that moment.
      const corrected = await store.correctMileage(id, value.mileage, (current) =>
        checkCorrection(current.highestDoneMileage, value.mileage),
      );
      // null: deleted after the check above.
      if (!corrected) throw new NotFoundError(VEHICLE_NOT_FOUND);
      return corrected;
    },

    async remove(id: string): Promise<void> {
      if (!(await store.deleteVehicle(id))) throw new NotFoundError(VEHICLE_NOT_FOUND);
    },
  };
}
