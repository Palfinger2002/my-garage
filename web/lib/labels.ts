// The text shown for the API values. Only for display: forms and requests keep the values.
// A Record needs every value, so typecheck fails when a new value has no label.
import type { TaskCategory, TaskPriority, TaskStatus, VehicleType } from './types.ts';

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  repair: 'Repair',
  replace: 'Replace',
  upgrade: 'Upgrade',
  maintenance: 'Maintenance',
};

// Used for the column titles and the move buttons.
export const STATUS_LABELS: Record<TaskStatus, string> = {
  planned: 'Planned',
  in_progress: 'In progress',
  done: 'Done',
};

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  car: 'Car',
  scooter: 'Scooter',
  motorcycle: 'Motorcycle',
};
