import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { requireApiKey } from './apiKey.ts';
import { createStore } from './db/store.ts';
import { healthRouter } from './routes/health.ts';
import { vehiclesRouter } from './routes/vehicles.ts';
import { tasksRouter } from './routes/tasks.ts';
import { NotFoundError, RuleError } from './services/errors.ts';
import { createHealthService } from './services/health.ts';
import { createTaskService } from './services/tasks.ts';
import { createVehicleService } from './services/vehicles.ts';

export function createApp(store = createStore(), apiKey = process.env.API_KEY) {
  const vehicles = createVehicleService(store);
  const tasks = createTaskService(store);

  const app = express();
  app.use('/health', healthRouter(createHealthService(store)));

  // Everything below needs the key, and the body of a refused request is not read.
  app.use(requireApiKey(apiKey));

  app.use(express.json());

  app.use('/vehicles', vehiclesRouter(vehicles));
  app.use('/vehicles/:vehicleId/tasks', tasksRouter(vehicles, tasks));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Body-parser errors (malformed JSON, ...) carry a 4xx status; anything else is a bug.
  // Express knows an error handler by its 4 parameters, so next stays even though it is unused.
  // ErrorRequestHandler types err as any: it can be anything that was thrown.
  const handleError: ErrorRequestHandler = (err, req, res, next) => {
    // What a service refused (see services/errors.ts).
    if (err instanceof NotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    if (err instanceof RuleError) {
      res.status(400).json({ error: err.message });
      return;
    }
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request body' });
  };
  app.use(handleError);

  return app;
}
