// The only place with domain types. They match the JSON of the API in api/ exactly.
// Optional fields are left out of the JSON when not set (never null).

export const VEHICLE_TYPES = ['car', 'scooter', 'motorcycle'] as const;
export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const TASK_CATEGORIES = ['repair', 'replace', 'upgrade', 'maintenance'] as const;
export type TaskCategory = (typeof TASK_CATEGORIES)[number];

// Same order as the columns on the vehicle page.
export const TASK_STATUSES = ['planned', 'in_progress', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface Vehicle {
  id: string;
  type: VehicleType;
  name: string;
  make: string;
  model: string;
  year?: number;
  mileage: number; // the API defaults it to 0
}

export interface Task {
  id: string;
  vehicleId: string;
  title: string;
  category: TaskCategory;
  status: TaskStatus; // the API defaults it to planned
  priority: TaskPriority; // the API defaults it to medium
  estimatedCost?: number;
  actualCost?: number;
  completedAt?: string; // YYYY-MM-DD or an ISO timestamp; required by the API when status is done
  mileageAtCompletion?: number; // required by the API when status is done
  notes?: string;
}

// GET /vehicles/:id/summary
export interface Summary {
  spent: number;
  planned: number;
}

// Every API error body.
export interface ApiError {
  error: string;
}

// POST /vehicles: type, name, make and model are required.
export type NewVehicle = Omit<Vehicle, 'id' | 'year' | 'mileage'> & {
  year?: number;
  mileage?: number;
};

// POST /vehicles/:id/tasks: title and category are required.
export type NewTask = Omit<Task, 'id' | 'vehicleId' | 'status' | 'priority'> & {
  status?: TaskStatus;
  priority?: TaskPriority;
};

// PATCH /vehicles/:id/tasks/:taskId: only the fields that are sent.
export type TaskPatch = Partial<NewTask>;
