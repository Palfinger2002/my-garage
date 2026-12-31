import 'server-only';
import { callApi } from './callApi.ts';
import type {
  MileageCorrection,
  NewTask,
  NewVehicle,
  Summary,
  Task,
  TaskPatch,
  Vehicle,
  VehiclePatch,
} from './types.ts';

// Calls the API at API_URL with the secret API_KEY. Only for the Next.js server: pages read with it,
// Server Actions change with it. 'server-only' breaks the build if a client component imports this
// file, so the key can't reach the browser. Never read API_KEY anywhere else.

export { ApiError, ApiUnavailableError } from './callApi.ts';

// Reading: after this the page says that the demo is waking up, and tries again by itself.
const READ_TIMEOUT_MS = 5_000;

// Read on every call, not on import: "next build" works without these variables.
function env(name: 'API_URL' | 'API_KEY'): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set. Copy web/.env.example to web/.env`);
  return value;
}

// Changes (they have a method) get no time limit: the API could still save a change that was given up,
// and a second try would save it twice. runAction calls checkApi first instead.
function request<T>(path: string, init?: { method: string; body?: string }): Promise<T> {
  const options = init ?? { timeoutMs: READ_TIMEOUT_MS };
  return callApi<T>({ url: env('API_URL'), key: env('API_KEY') }, path, options);
}

// Throws ApiUnavailableError when the API is asleep. The call itself wakes it up.
export async function checkApi(): Promise<void> {
  await request('/health');
}

export function listVehicles(): Promise<Vehicle[]> {
  return request<Vehicle[]>('/vehicles');
}

export function createVehicle(vehicle: NewVehicle): Promise<Vehicle> {
  return request<Vehicle>('/vehicles', { method: 'POST', body: JSON.stringify(vehicle) });
}

// The id comes from the page URL, so it is encoded before it goes into the API path.
const vehiclePath = (id: string) => `/vehicles/${encodeURIComponent(id)}`;

export function getVehicle(id: string): Promise<Vehicle> {
  return request<Vehicle>(vehiclePath(id));
}

export function updateVehicle(id: string, patch: VehiclePatch): Promise<Vehicle> {
  return request<Vehicle>(vehiclePath(id), { method: 'PATCH', body: JSON.stringify(patch) });
}

// Unlike updateVehicle, this can lower the mileage, but not below the vehicle's done tasks.
export function correctMileage(id: string, correction: MileageCorrection): Promise<Vehicle> {
  return request<Vehicle>(`${vehiclePath(id)}/mileage-correction`, {
    method: 'POST',
    body: JSON.stringify(correction),
  });
}

// Deletes the vehicle and all its tasks (the API does that). Resolves with nothing (204).
export function deleteVehicle(id: string): Promise<void> {
  return request<void>(vehiclePath(id), { method: 'DELETE' });
}

export function getSummary(vehicleId: string): Promise<Summary> {
  return request<Summary>(`${vehiclePath(vehicleId)}/summary`);
}

export function listTasks(vehicleId: string): Promise<Task[]> {
  return request<Task[]>(`${vehiclePath(vehicleId)}/tasks`);
}

export function createTask(vehicleId: string, task: NewTask): Promise<Task> {
  return request<Task>(`${vehiclePath(vehicleId)}/tasks`, { method: 'POST', body: JSON.stringify(task) });
}

const taskPath = (vehicleId: string, taskId: string) =>
  `${vehiclePath(vehicleId)}/tasks/${encodeURIComponent(taskId)}`;

export function updateTask(vehicleId: string, taskId: string, patch: TaskPatch): Promise<Task> {
  return request<Task>(taskPath(vehicleId, taskId), { method: 'PATCH', body: JSON.stringify(patch) });
}

// Resolves with nothing (204).
export function deleteTask(vehicleId: string, taskId: string): Promise<void> {
  return request<void>(taskPath(vehicleId, taskId), { method: 'DELETE' });
}
