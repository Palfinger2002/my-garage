import express from 'express';
import type { HealthService } from '../services/health.ts';

// For the hosting and the web app: is the API up, and can it reach the database?
export function healthRouter(health: HealthService) {
  const router = express.Router();

  router.get('/', async (req, res) => {
    if (await health.databaseAnswers()) res.json({ status: 'ok' });
    else res.status(503).json({ error: 'Database is not available' });
  });

  return router;
}
