import supertest from 'supertest';
import type { Express } from 'express';
import { testApiKey } from './env.ts';

// supertest's request(app) that also sends the API key, like the web app does.
export default function request(app: Express) {
  return supertest.agent(app).set('X-API-Key', testApiKey);
}
