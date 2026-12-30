'use server';

import { createTask, deleteTask, updateTask } from '@/lib/api';
import { donePatchFrom, newTaskFrom, taskPatchFrom } from '@/lib/requests';
import { runAction } from '@/lib/runAction';
import type { ActionResult } from '@/lib/runAction';
import type { TaskStatus } from '@/lib/types';

// Server Actions: the browser calls them, but they run on the Next.js server.

export async function addTask(vehicleId: string, data: FormData): Promise<ActionResult> {
  return runAction(() => createTask(vehicleId, newTaskFrom(data)), vehicleId);
}

// shownDate: see taskPatchFrom.
export async function editTask(
  vehicleId: string,
  taskId: string,
  shownDate: string,
  data: FormData,
): Promise<ActionResult> {
  return runAction(() => updateTask(vehicleId, taskId, taskPatchFrom(data, shownDate)), vehicleId);
}

export async function completeTask(vehicleId: string, taskId: string, data: FormData): Promise<ActionResult> {
  return runAction(() => updateTask(vehicleId, taskId, donePatchFrom(data)), vehicleId);
}

export async function moveTask(vehicleId: string, taskId: string, status: TaskStatus): Promise<ActionResult> {
  return runAction(() => updateTask(vehicleId, taskId, { status }), vehicleId);
}

export async function removeTask(vehicleId: string, taskId: string): Promise<ActionResult> {
  return runAction(() => deleteTask(vehicleId, taskId), vehicleId);
}
