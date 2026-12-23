import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { TaskService } from '../services/tasks.ts';
import type { VehicleService } from '../services/vehicles.ts';

// :vehicleId comes from the mount path in app.ts (mergeParams). Express types only see the params
// in this router's own paths, so the handlers name both.
type TaskParams = { vehicleId: string; taskId: string };

// Mounted at /vehicles/:vehicleId/tasks. An unknown vehicle is always a 404, checked before the body.
// Only HTTP. The services throw when something is not found or not allowed; app.ts answers those errors.
export function tasksRouter(vehicles: VehicleService, tasks: TaskService) {
  const router = express.Router({ mergeParams: true });

  router.use(async (req: Request<TaskParams>, res: Response, next: NextFunction) => {
    await vehicles.get(req.params.vehicleId);
    next();
  });

  router.post('/', async (req: Request<TaskParams>, res: Response) => {
    res.status(201).json(await tasks.create(req.params.vehicleId, req.body));
  });

  router.get('/', async (req: Request<TaskParams>, res: Response) => {
    res.json(await tasks.list(req.params.vehicleId));
  });

  router.get('/:taskId', async (req: Request<TaskParams>, res: Response) => {
    res.json(await tasks.get(req.params.vehicleId, req.params.taskId));
  });

  router.patch('/:taskId', async (req: Request<TaskParams>, res: Response) => {
    res.json(await tasks.update(req.params.vehicleId, req.params.taskId, req.body));
  });

  router.delete('/:taskId', async (req: Request<TaskParams>, res: Response) => {
    await tasks.remove(req.params.vehicleId, req.params.taskId);
    res.status(204).end();
  });

  return router;
}
