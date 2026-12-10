const express = require('express');
const { createStore } = require('./db/store');
const { vehiclesRouter } = require('./routes/vehicles');
const { tasksRouter } = require('./routes/tasks');

function createApp(store = createStore()) {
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

module.exports = { createApp };
