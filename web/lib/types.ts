// The domain types come from the Zod schemas in shared/schemas.ts. Change fields there, not here.
// Import only types from '@my-garage/shared': a normal import would send Zod to the browser.
export type {
  MileageCorrection,
  NewTask,
  NewVehicle,
  Summary,
  Task,
  TaskCategory,
  TaskPatch,
  TaskPriority,
  TaskStatus,
  Vehicle,
  VehiclePatch,
  VehicleType,
} from '@my-garage/shared';
export { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, VEHICLE_TYPES } from '@my-garage/shared/options';
