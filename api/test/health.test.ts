import { test } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import { createApp } from '../app.ts';
import { createStore } from '../db/store.ts';

test('GET /health returns 200 when the database answers', async () => {
  const res = await request(createApp()).get('/health');

  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body, { status: 'ok' });
});

test('GET /health returns 503 { error } when the database does not answer, and logs why', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const boom = new Error('boom');
  const ping = async () => {
    throw boom;
  };

  const res = await request(createApp({ ...createStore(), ping })).get('/health');

  assert.strictEqual(res.status, 503);
  assert.deepStrictEqual(res.body, { error: 'Database is not available' });
  assert.deepStrictEqual(log.mock.calls.map((call) => call.arguments), [[boom]]);
});
