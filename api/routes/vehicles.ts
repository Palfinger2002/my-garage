import express from 'express';
import type { Store } from '../db/store.ts';
import type { Task } from '../types.ts';
import { checkMileage, validateVehicle } from '../validation.ts';

// Money totals are rounded to 2 decimals, so 0.1 + 0.2 reports 0.3. Only the total is rounded.
// A task without that cost counts as 0.
const sumCost = (tasks: Task[], field: 'actualCost' | 'estimatedCost'): number =>
  Math.round(tasks.reduce((total, task) => total + (task[field] ?? 0), 0) * 100) / 100;

export function vehiclesRouter(store: Store) {
  const router = express.Router();

  router.post('/', async (req, res) => {
    const { value, error } = validateVehicle(req.body);
    if (error !== undefined) return res.status(400).json({ error });
    res.status(201).json(await store.createVehicle(value));
  });

  router.get('/', async (req, res) => {
    res.json(await store.listVehicles());
  });

  router.get('/:id', async (req, res) => {
    const vehicle = await store.getVehicle(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(vehicle);
  });

  router.get('/:id/summary', async (req, res) => {
    const tasks = await store.listTasks(req.params.id);
    if (!tasks) return res.status(404).json({ error: 'Vehicle not found' });
    res.json({
      spent: sumCost(tasks.filter((t) => t.status === 'done'), 'actualCost'),
      planned: sumCost(tasks.filter((t) => t.status !== 'done'), 'estimatedCost'),
    });
  });

  router.patch('/:id', async (req, res) => {
    const vehicle = await store.getVehicle(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    const { value, error } = validateVehicle(req.body, { partial: true });
    if (error !== undefined) return res.status(400).json({ error });
    const mileageError = checkMileage(vehicle.mileage, value.mileage);
    if (mileageError) return res.status(400).json({ error: mileageError });
    const updated = await store.updateVehicle(req.params.id, value);
    // null: deleted after the check above.
    if (!updated) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(updated);
  });

  router.delete('/:id', async (req, res) => {
    if (!(await store.deleteVehicle(req.params.id))) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    res.status(204).end();
  });

  return router;
}
