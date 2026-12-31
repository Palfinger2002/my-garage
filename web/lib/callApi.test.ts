import { after, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ApiError, ApiUnavailableError, callApi } from './callApi.ts';

// A small real server instead of the API: it remembers the last request and sends the chosen answer.
// hang: 'answer' never answers, 'body' stops in the middle of the body.
let answer: { status: number; body: string; hang?: 'answer' | 'body' } = { status: 200, body: '{}' };
let last: IncomingMessage;
const server = createServer((req, res) => {
  last = req;
  if (answer.hang === 'answer') return;
  res.writeHead(answer.status);
  if (answer.hang === 'body') res.write(answer.body);
  else res.end(answer.body);
});

let api: { url: string; key: string };
before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  api = { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, key: 'secret-key' };
});
after(() => {
  server.closeAllConnections();
  server.close();
});

// An API that does not answer is logged. Not printed in the tests, only remembered.
const log = mock.method(console, 'error', () => {});
beforeEach(() => log.mock.resetCalls());

describe('callApi', () => {
  it('sends the API key with every method', async () => {
    answer = { status: 200, body: '{}' };
    for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
      await callApi(api, '/vehicles', { method });
      assert.equal(last.method, method);
      assert.equal(last.url, '/vehicles');
      assert.equal(last.headers['x-api-key'], 'secret-key');
    }
  });

  it('returns the parsed JSON', async () => {
    answer = { status: 200, body: '[{"id":"v1"}]' };
    assert.deepEqual(await callApi(api, '/vehicles'), [{ id: 'v1' }]);
  });

  it('returns nothing for 204', async () => {
    answer = { status: 204, body: '' };
    assert.equal(await callApi(api, '/vehicles/v1', { method: 'DELETE' }), undefined);
  });

  it("throws an ApiError with the API's own text and status", async () => {
    answer = { status: 404, body: '{"error":"Vehicle not found"}' };
    await assert.rejects(callApi(api, '/vehicles/x'), (err) => {
      assert.ok(err instanceof ApiError);
      assert.equal(err.message, 'Vehicle not found');
      assert.equal(err.status, 404);
      return true;
    });
  });

  it('throws an ApiError with the status when the answer has no { error }', async () => {
    answer = { status: 500, body: '<html>' };
    await assert.rejects(callApi(api, '/vehicles'), { message: 'Request failed (500)', status: 500 });
  });

  it('never puts the key into the error text', async () => {
    // Port 1: nothing listens there.
    await assert.rejects(callApi({ url: 'http://127.0.0.1:1', key: 'secret-key' }, '/vehicles'), (err) => {
      assert.ok(err instanceof Error);
      assert.ok(!err.message.includes('secret-key'));
      return true;
    });
    assert.ok(!JSON.stringify(log.mock.calls.map((call) => call.arguments.map(String))).includes('secret-key'));
  });
});

// Render stops the API when nobody uses it. Until it is up again, any of these can happen.
describe('callApi, when the API is asleep or stopped', () => {
  it('throws ApiUnavailableError when nothing listens at the address, and logs the address', async () => {
    await assert.rejects(callApi({ url: 'http://127.0.0.1:1', key: 'k' }, '/vehicles'), ApiUnavailableError);
    assert.match(String(log.mock.calls[0].arguments[0]), /http:\/\/127\.0\.0\.1:1\/vehicles/);
  });

  it('throws ApiUnavailableError for 502, 503 and 504, even with an { error } text', async () => {
    for (const status of [502, 503, 504]) {
      answer = { status, body: '{"error":"Database is not available"}' };
      await assert.rejects(callApi(api, '/health'), ApiUnavailableError);
    }
  });

  it('throws ApiUnavailableError for a page that is not JSON, such as a loading page of the hosting', async () => {
    answer = { status: 200, body: '<html>Starting…</html>' };
    await assert.rejects(callApi(api, '/vehicles'), ApiUnavailableError);
  });

  it('throws ApiUnavailableError when there is no answer in time', async () => {
    answer = { status: 200, body: '', hang: 'answer' };
    await assert.rejects(callApi(api, '/vehicles', { timeoutMs: 50 }), ApiUnavailableError);
  });

  it('throws ApiUnavailableError when the answer stops in the middle', async () => {
    answer = { status: 200, body: '[{"id":', hang: 'body' };
    await assert.rejects(callApi(api, '/vehicles', { timeoutMs: 50 }), ApiUnavailableError);
  });
});
