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

// On the server, calls go straight to the API at API_URL. In the browser they still go to /api/...,
// which next.config.ts forwards to the API; that ends when every form uses a Server Action.

export const CANT_REACH_API = "Can't reach the API. Is it running on port 3000?";

// The API answered with an error status. The message is its { error } text.
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function hasErrorMessage(body: unknown): body is { error: string } {
  return typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string';
}

// Read on every call, not on import: "next build" works without API_URL.
function baseUrl(): string {
  if (typeof window !== 'undefined') return '/api';
  const url = process.env.API_URL;
  if (!url) throw new Error('API_URL is not set. Copy web/.env.example to web/.env');
  return url;
}

// Sends JSON and returns the parsed JSON. On an error status it throws an ApiError whose message
// is the API's { error } text, so components can show err.message as it is.
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${baseUrl()}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: 'no-store', // always fresh data
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw new Error(CANT_REACH_API);
  }

  if (res.status === 204) return undefined as T;

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }

  if (!res.ok) {
    if (hasErrorMessage(body)) throw new ApiError(body.error, res.status);
    // Not JSON: when the API is down, the Next.js rewrite answers with a plain 500.
    throw new ApiError(res.status >= 500 ? CANT_REACH_API : `Request failed (${res.status})`, res.status);
  }
  return body as T;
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
