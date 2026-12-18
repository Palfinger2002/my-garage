import { test } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import { createApp } from '../app.ts';

test('unknown route returns 404 with { error }', async () => {
  const app = createApp();
  const res = await request(app).get('/nope');

  assert.strictEqual(res.status, 404);
  assert.strictEqual(typeof res.body.error, 'string');
});
