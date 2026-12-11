const express = require('express');
const { validateVehicle } = require('../validation');

function vehiclesRouter(store) {
  const router = express.Router();

  router.post('/', (req, res) => {
    const { value, error } = validateVehicle(req.body);
    if (error) return res.status(400).json({ error });
    res.status(201).json(store.createVehicle(value));
  });

  router.get('/', (req, res) => {
    res.json(store.listVehicles());
  });

  router.get('/:id', (req, res) => {
    const vehicle = store.getVehicle(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(vehicle);
  });

  router.patch('/:id', (req, res) => {
    const vehicle = store.getVehicle(req.params.id);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    const { value, error } = validateVehicle(req.body, { partial: true });
    if (error) return res.status(400).json({ error });
    if (value.mileage !== undefined && value.mileage < vehicle.mileage) {
      return res.status(400).json({ error: `mileage can not decrease (current: ${vehicle.mileage})` });
    }
    res.json(store.updateVehicle(req.params.id, value));
  });

  router.delete('/:id', (req, res) => {
    if (!store.deleteVehicle(req.params.id)) {
      return res.status(404).json({ error: 'Vehicle not found' });
    }
    res.status(204).end();
  });

  return router;
}

module.exports = { vehiclesRouter };
