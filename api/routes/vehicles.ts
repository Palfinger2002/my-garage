import express from 'express';
import type { VehicleService } from '../services/vehicles.ts';

// Only HTTP. The service throws when something is not found or not allowed; app.ts answers those errors.
export function vehiclesRouter(vehicles: VehicleService) {
  const router = express.Router();

  router.post('/', async (req, res) => {
    res.status(201).json(await vehicles.create(req.body));
  });

  router.get('/', async (req, res) => {
    res.json(await vehicles.list());
  });

  router.get('/:id', async (req, res) => {
    res.json(await vehicles.get(req.params.id));
  });

  router.get('/:id/summary', async (req, res) => {
    res.json(await vehicles.summary(req.params.id));
  });

  router.patch('/:id', async (req, res) => {
    res.json(await vehicles.update(req.params.id, req.body));
  });

  router.post('/:id/mileage-correction', async (req, res) => {
    res.json(await vehicles.correctMileage(req.params.id, req.body));
  });

  router.delete('/:id', async (req, res) => {
    await vehicles.remove(req.params.id);
    res.status(204).end();
  });

  return router;
}
