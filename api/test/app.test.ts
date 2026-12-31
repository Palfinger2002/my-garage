import { test, describe } from 'node:test';
import assert from 'node:assert';
import { createApp } from '../app.ts';
import { createStore } from '../db/store.ts';
import request from './request.ts';

test('unknown route returns 404 with { error }', async () => {
  const app = createApp();
  const res = await request(app).get('/nope');

  assert.strictEqual(res.status, 404);
  assert.strictEqual(typeof res.body.error, 'string');
});

describe('a store error returns 500 { error } and is logged', () => {
  const boom = new Error('boom');
  const fail = async () => {
    throw boom;
  };

  test('in a route handler', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const app = createApp({ ...createStore(), listVehicles: fail });

    const res = await request(app).get('/vehicles');

    assert.strictEqual(res.status, 500);
    assert.deepStrictEqual(res.body, { error: 'Internal server error' });
    assert.deepStrictEqual(log.mock.calls.map((call) => call.arguments), [[boom]]);
  });

  test('in the vehicle check of the tasks router', async (t) => {
    const log = t.mock.method(console, 'error', () => {});
    const app = createApp({ ...createStore(), getVehicle: fail });

    const res = await request(app).get('/vehicles/any-id/tasks');

    assert.strictEqual(res.status, 500);
    assert.deepStrictEqual(res.body, { error: 'Internal server error' });
    assert.deepStrictEqual(log.mock.calls.map((call) => call.arguments), [[boom]]);
  });
});
