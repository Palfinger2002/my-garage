const { test } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { createApp } = require('../app');

test('unknown route returns 404 with { error }', async () => {
  const app = createApp();
  const res = await request(app).get('/nope');

  assert.strictEqual(res.status, 404);
  assert.strictEqual(typeof res.body.error, 'string');
});
