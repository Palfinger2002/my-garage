import { test, describe } from 'node:test';
import assert from 'node:assert';
import request from 'supertest'; // the plain one: these tests set the key themselves
import { createApp } from '../app.ts';
import { createStore } from '../db/store.ts';
import { testApiKey } from './env.ts';

const REFUSED = { error: 'API key is missing or wrong' };
const vehicle = { type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla' };

describe('a request without the right key gets 401', () => {
  test('on every route, also an unknown one', async () => {
    const app = createApp();
    for (const res of [
      await request(app).get('/vehicles'),
      await request(app).get('/vehicles/any-id'),
      await request(app).get('/vehicles/any-id/tasks'),
      await request(app).get('/nope'),
    ]) {
      assert.strictEqual(res.status, 401);
      assert.deepStrictEqual(res.body, REFUSED);
    }
  });

  test('when the key is wrong, empty, or only a part of the right one', async () => {
    const app = createApp();
    for (const key of ['wrong', '', testApiKey.slice(0, -1), `${testApiKey}x`]) {
      const res = await request(app).get('/vehicles').set('X-API-Key', key);
      assert.strictEqual(res.status, 401, key);
      assert.deepStrictEqual(res.body, REFUSED);
    }
  });

  test('and changes nothing', async () => {
    const res = await request(createApp()).post('/vehicles').send(vehicle);

    assert.strictEqual(res.status, 401);
    assert.deepStrictEqual(await createStore().listVehicles(), []);
  });

  test('before the body is read, so malformed JSON is 401 too', async () => {
    const res = await request(createApp()).post('/vehicles').set('Content-Type', 'application/json').send('{');

    assert.strictEqual(res.status, 401);
  });
});

test('the right key is let through', async () => {
  const res = await request(createApp()).get('/vehicles').set('X-API-Key', testApiKey);

  assert.strictEqual(res.status, 200);
});

test('GET /health needs no key', async () => {
  const res = await request(createApp()).get('/health');

  assert.strictEqual(res.status, 200);
});

test('the app does not start without a key, so it is never open by mistake', () => {
  assert.throws(() => createApp(createStore(), ''), { message: 'API_KEY is not set. Copy api/.env.example to api/.env.' });
});
