import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { Store } from '../db/store.ts';
import { validateTask, checkDoneTask } from '../validation.ts';

// :vehicleId comes from the mount path in app.ts (mergeParams). Express types only see the params
// in this router's own paths, so the handlers name both.
type TaskParams = { vehicleId: string; taskId: string };

// Mounted at /vehicles/:vehicleId/tasks. An unknown vehicle is always a 404, checked before the body.
export function tasksRouter(store: Store) {
  const router = express.Router({ mergeParams: true });

  router.use(async (req: Request<TaskParams>, res: Response, next: NextFunction) => {
    if (!(await store.getVehicle(req.params.vehicleId))) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    next();
  });

  router.post('/', async (req: Request<TaskParams>, res: Response) => {
    const { value, error } = validateTask(req.body);
    if (error !== undefined) return res.status(400).json({ error });
    const doneError = checkDoneTask(value);
    if (doneError) return res.status(400).json({ error: doneError });
    const task = await store.createTask(req.params.vehicleId, value);
    // null: the vehicle was deleted after the check in router.use.
    if (!task) return res.status(404).json({ error: 'Vehicle not found' });
    res.status(201).json(task);
  });

  router.get('/', async (req: Request<TaskParams>, res: Response) => {
    const tasks = await store.listTasks(req.params.vehicleId);
    if (!tasks) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(tasks);
  });

  router.get('/:taskId', async (req: Request<TaskParams>, res: Response) => {
    const task = await store.getTask(req.params.vehicleId, req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json(task);
  });

  router.patch('/:taskId', async (req: Request<TaskParams>, res: Response) => {
    const { vehicleId, taskId } = req.params;
    const task = await store.getTask(vehicleId, taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    const { value, error } = validateTask(req.body, { partial: true });
    if (error !== undefined) return res.status(400).json({ error });
    const doneError = checkDoneTask({ ...task, ...value });
    if (doneError) return res.status(400).json({ error: doneError });
    const updated = await store.updateTask(vehicleId, taskId, value);
    if (!updated) return res.status(404).json({ error: 'Task not found' });
    res.json(updated);
  });

  router.delete('/:taskId', async (req: Request<TaskParams>, res: Response) => {
    if (!(await store.deleteTask(req.params.vehicleId, req.params.taskId))) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.status(204).end();
  });

  return router;
}
