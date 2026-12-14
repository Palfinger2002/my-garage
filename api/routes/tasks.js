const express = require('express');
const { validateTask, checkDoneTask } = require('../validation');

// Mounted at /vehicles/:vehicleId/tasks. An unknown vehicle is always a 404, checked before the body.
function tasksRouter(store) {
  const router = express.Router({ mergeParams: true });

  router.use((req, res, next) => {
    if (!store.getVehicle(req.params.vehicleId)) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    next();
  });

  router.post('/', (req, res) => {
    const { value, error } = validateTask(req.body);
    if (error) return res.status(400).json({ error });
    const doneError = checkDoneTask(value);
    if (doneError) return res.status(400).json({ error: doneError });
    res.status(201).json(store.createTask(req.params.vehicleId, value));
  });

  router.get('/', (req, res) => {
    res.json(store.listTasks(req.params.vehicleId));
  });

  router.get('/:taskId', (req, res) => {
    const task = store.getTask(req.params.vehicleId, req.params.taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    res.json(task);
  });

  router.patch('/:taskId', (req, res) => {
    const { vehicleId, taskId } = req.params;
    const task = store.getTask(vehicleId, taskId);
    if (!task) return res.status(404).json({ error: 'Task not found' });
    const { value, error } = validateTask(req.body, { partial: true });
    if (error) return res.status(400).json({ error });
    const doneError = checkDoneTask({ ...task, ...value });
    if (doneError) return res.status(400).json({ error: doneError });
    res.json(store.updateTask(vehicleId, taskId, value));
  });

  router.delete('/:taskId', (req, res) => {
    if (!store.deleteTask(req.params.vehicleId, req.params.taskId)) {
      return res.status(404).json({ error: 'Task not found' });
    }
    res.status(204).end();
  });

  return router;
}

module.exports = { tasksRouter };
