import express from 'express';
import { createStore } from './db/store.ts';
import { vehiclesRouter } from './routes/vehicles.js';
import { tasksRouter } from './routes/tasks.js';

export function createApp(store = createStore()) {
  const app = express();
  app.use(express.json());

  app.use('/vehicles', vehiclesRouter(store));
  app.use('/vehicles/:vehicleId/tasks', tasksRouter(store));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Body-parser errors (malformed JSON, ...) carry a 4xx status; anything else is a bug.
  app.use((err, req, res, next) => {
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request body' });
  });

  return app;
}
