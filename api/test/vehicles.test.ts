import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createApp } from '../app.ts';
import { createStore } from '../db/store.ts';
import type { Express } from 'express';
import type { Response } from 'supertest';
import type { Store } from '../db/store.ts';
import type { Summary, Vehicle } from '../types.ts';
import request from './request.ts';

// Request bodies may hold invalid values on purpose, so their overrides are loose.
type Body = Record<string, unknown>;

const validVehicle = (overrides = {}) => ({
  type: 'car',
  name: 'Daily',
  make: 'Toyota',
  model: 'Corolla',
  year: 2015,
  mileage: 120000,
  ...overrides,
});

let app: Express;
let store: Store;
beforeEach(() => {
  store = createStore();
  app = createApp(store);
});

const assertError = (res: Response, status: number) => {
  assert.strictEqual(res.status, status);
  assert.strictEqual(typeof res.body.error, 'string');
  assert.ok(res.body.error.length > 0);
};

const createVehicle = async (overrides?: Body): Promise<Vehicle> => {
  const res = await request(app).post('/vehicles').send(validVehicle(overrides));
  assert.strictEqual(res.status, 201);
  return res.body;
};

describe('POST /vehicles', () => {
  test('creates a vehicle: 201, generated id, given fields, persisted', async () => {
    const res = await request(app).post('/vehicles').send(validVehicle());

    assert.strictEqual(res.status, 201);
    assert.strictEqual(typeof res.body.id, 'string');
    assert.deepStrictEqual(res.body, { ...validVehicle(), id: res.body.id });
    assert.deepStrictEqual(await store.getVehicle(res.body.id), res.body);
  });

  test('accepts every vehicle type', async () => {
    for (const type of ['car', 'scooter', 'motorcycle']) {
      const res = await request(app).post('/vehicles').send(validVehicle({ type }));
      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.type, type);
    }
  });

  test('year and mileage are optional; mileage defaults to 0', async () => {
    const { year, mileage, ...required } = validVehicle();

    const res = await request(app).post('/vehicles').send(required);

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.mileage, 0);
    assert.strictEqual('year' in res.body, false);
  });

  test('ignores a client-supplied id and unknown fields', async () => {
    const res = await request(app)
      .post('/vehicles')
      .send(validVehicle({ id: 'my-own-id', color: 'red', vehicleId: 'x' }));

    assert.strictEqual(res.status, 201);
    assert.notStrictEqual(res.body.id, 'my-own-id');
    assert.strictEqual('color' in res.body, false);
    assert.strictEqual('vehicleId' in res.body, false);
    assert.deepStrictEqual(res.body, { ...validVehicle(), id: res.body.id });
    assert.strictEqual(await store.getVehicle('my-own-id'), null);
  });

  describe('400 { error } for invalid input, and nothing is stored', () => {
    const cases = {
      'missing type': { type: undefined },
      'unknown type': { type: 'boat' },
      'non-string type': { type: 1 },
      'missing name': { name: undefined },
      'empty name': { name: '' },
      'blank name': { name: '   ' },
      'non-string name': { name: 42 },
      'missing make': { make: undefined },
      'empty make': { make: '' },
      'non-string make': { make: [] },
      'missing model': { model: undefined },
      'empty model': { model: '' },
      'non-string model': { model: {} },
      'string year': { year: '2015' },
      'fractional year': { year: 2015.5 },
      'year before 1900': { year: 1899 },
      'year too far in the future': { year: new Date().getFullYear() + 2 },
      'null year': { year: null },
      'string mileage': { mileage: '100' },
      'negative mileage': { mileage: -1 },
      'null mileage': { mileage: null },
    };

    for (const [label, overrides] of Object.entries(cases)) {
      test(label, async () => {
        const res = await request(app).post('/vehicles').send(validVehicle(overrides));

        assertError(res, 400);
        assert.deepStrictEqual(await store.listVehicles(), []);
      });
    }
  });

  test('accepts year 1900 and next year, and mileage 0', async () => {
    for (const overrides of [
      { year: 1900 },
      { year: new Date().getFullYear() + 1 },
      { mileage: 0 },
    ]) {
      const res = await request(app).post('/vehicles').send(validVehicle(overrides));
      assert.strictEqual(res.status, 201);
    }
  });

  describe('bad request bodies', () => {
    test('malformed JSON returns 400 { error }', async () => {
      const res = await request(app)
        .post('/vehicles')
        .set('Content-Type', 'application/json')
        .send('{"type": "car", ');

      assertError(res, 400);
      assert.deepStrictEqual(await store.listVehicles(), []);
    });

    test('missing body returns 400 { error }', async () => {
      const res = await request(app).post('/vehicles');

      assertError(res, 400);
      assert.deepStrictEqual(await store.listVehicles(), []);
    });

    test('empty JSON body with content-type set returns 400 { error }', async () => {
      const res = await request(app)
        .post('/vehicles')
        .set('Content-Type', 'application/json')
        .send('');

      assertError(res, 400);
    });

    for (const [label, body] of Object.entries({
      array: '[]',
      'array of objects': '[{"type":"car"}]',
      string: '"car"',
      number: '42',
      boolean: 'true',
      null: 'null',
    })) {
      test(`non-object body (${label}) returns 400 { error }`, async () => {
        const res = await request(app)
          .post('/vehicles')
          .set('Content-Type', 'application/json')
          .send(body);

        assertError(res, 400);
        assert.deepStrictEqual(await store.listVehicles(), []);
      });
    }

    test('non-JSON body (text/plain) returns 400 { error }', async () => {
      const res = await request(app)
        .post('/vehicles')
        .set('Content-Type', 'text/plain')
        .send('type=car');

      assertError(res, 400);
    });
  });
});

describe('GET /vehicles', () => {
  test('returns 200 and [] when there are no vehicles', async () => {
    const res = await request(app).get('/vehicles');

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, []);
  });

  test('returns all vehicles', async () => {
    const a = await createVehicle({ name: 'A' });
    const b = await createVehicle({ name: 'B', type: 'scooter' });

    const res = await request(app).get('/vehicles');

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, [a, b]);
  });
});

describe('GET /vehicles/:id', () => {
  test('returns the vehicle', async () => {
    const v = await createVehicle();

    const res = await request(app).get(`/vehicles/${v.id}`);

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, v);
  });

  test('404 { error } for an unknown id', async () => {
    assertError(await request(app).get('/vehicles/missing'), 404);
  });
});

describe('PATCH /vehicles/:id', () => {
  test('updates only the sent fields and persists them', async () => {
    const v = await createVehicle();

    const res = await request(app)
      .patch(`/vehicles/${v.id}`)
      .send({ name: 'Renamed', mileage: 125000 });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { ...v, name: 'Renamed', mileage: 125000 });
    assert.deepStrictEqual(await store.getVehicle(v.id), res.body);
  });

  test('does not reset mileage to its default when mileage is not sent', async () => {
    const v = await createVehicle({ mileage: 120000 });

    const res = await request(app).patch(`/vehicles/${v.id}`).send({ name: 'Renamed' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.mileage, 120000);
    assert.strictEqual((await store.getVehicle(v.id))!.mileage, 120000);
  });

  test('keeps an explicit mileage of 0 when other fields are patched', async () => {
    const v = await createVehicle({ mileage: 0 });

    const res = await request(app).patch(`/vehicles/${v.id}`).send({ year: 2016 });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.mileage, 0);
    assert.strictEqual(res.body.year, 2016);
  });

  test('validates only the fields that were sent (required fields are not demanded)', async () => {
    const v = await createVehicle();

    for (const patch of [{ year: 2016 }, { type: 'motorcycle' }, { make: 'Honda' }, {}]) {
      const res = await request(app).patch(`/vehicles/${v.id}`).send(patch);
      assert.strictEqual(res.status, 200, JSON.stringify(patch));
    }
  });

  test('an empty patch {} changes nothing and returns the vehicle', async () => {
    const v = await createVehicle();

    const res = await request(app).patch(`/vehicles/${v.id}`).send({});

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, v);
  });

  test('a vehicle created without a year can be given one later', async () => {
    const { year, ...noYear } = validVehicle();
    const created = await request(app).post('/vehicles').send(noYear);

    const res = await request(app).patch(`/vehicles/${created.body.id}`).send({ year: 2010 });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.year, 2010);
  });

  describe('null removes the year', () => {
    test('{ year: null } -> 200, year is gone from the response and the store, the rest is kept', async () => {
      const v = await createVehicle();

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ year: null });

      assert.strictEqual(res.status, 200);
      assert.strictEqual('year' in res.body, false);
      const { year, ...rest } = v;
      assert.deepStrictEqual(res.body, rest);
      assert.deepStrictEqual(await store.getVehicle(v.id), rest);
    });

    test('{ year: null } on a vehicle without a year -> 200, no change', async () => {
      const v = await createVehicle({ year: undefined });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ year: null });

      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(res.body, v);
    });

    test('{ year: null, name } applies both', async () => {
      const v = await createVehicle();

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ year: null, name: 'Renamed' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual('year' in res.body, false);
      assert.strictEqual(res.body.name, 'Renamed');
    });
  });

  describe('400 { error } for an invalid patch, and the vehicle is unchanged', () => {
    const cases = {
      'unknown type': { type: 'boat' },
      'null type': { type: null },
      'empty name': { name: '' },
      'blank name': { name: '  ' },
      'non-string name': { name: 7 },
      'null name': { name: null },
      'empty make': { make: '' },
      'null make': { make: null },
      'empty model': { model: '' },
      'null model': { model: null },
      'string year': { year: '2016' },
      'year before 1900': { year: 1800 },
      'negative mileage': { mileage: -5 },
      'string mileage': { mileage: 'lots' },
      'null mileage': { mileage: null },
    };

    for (const [label, patch] of Object.entries(cases)) {
      test(label, async () => {
        const v = await createVehicle();

        const res = await request(app).patch(`/vehicles/${v.id}`).send(patch);

        assertError(res, 400);
        assert.deepStrictEqual(await store.getVehicle(v.id), v);
      });
    }

    test('a patch mixing valid and invalid fields applies none of them', async () => {
      const v = await createVehicle();

      const res = await request(app)
        .patch(`/vehicles/${v.id}`)
        .send({ name: 'Renamed', mileage: -1 });

      assertError(res, 400);
      assert.deepStrictEqual(await store.getVehicle(v.id), v);
    });
  });

  describe('mileage can not decrease', () => {
    test('a lower mileage returns 400 { error } and the vehicle is unchanged', async () => {
      const v = await createVehicle({ mileage: 120000 });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 119999 });

      assertError(res, 400);
      assert.deepStrictEqual(await store.getVehicle(v.id), v);
    });

    test('mileage 0 on a vehicle with mileage is rejected', async () => {
      const v = await createVehicle({ mileage: 120000 });

      assertError(await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 0 }), 400);
      assert.strictEqual((await store.getVehicle(v.id))!.mileage, 120000);
    });

    test('the same mileage is allowed', async () => {
      const v = await createVehicle({ mileage: 120000 });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 120000 });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.mileage, 120000);
    });

    test('a higher mileage is allowed, and can be raised again', async () => {
      const v = await createVehicle({ mileage: 120000 });

      assert.strictEqual((await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 120001 })).status, 200);
      const res = await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 130000 });

      assert.strictEqual(res.status, 200);
      assert.strictEqual((await store.getVehicle(v.id))!.mileage, 130000);
    });

    test('a lower mileage is rejected against the current value, not the original one', async () => {
      const v = await createVehicle({ mileage: 100 });
      await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 200 });

      assertError(await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 150 }), 400);
      assert.strictEqual((await store.getVehicle(v.id))!.mileage, 200);
    });

    test('a patch with a lower mileage and other valid fields applies none of them', async () => {
      const v = await createVehicle({ mileage: 120000 });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ name: 'Renamed', mileage: 1000 });

      assertError(res, 400);
      assert.deepStrictEqual(await store.getVehicle(v.id), v);
    });

    test('patching other fields without mileage still works', async () => {
      const v = await createVehicle({ mileage: 120000 });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ name: 'Renamed' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.mileage, 120000);
    });

    test('an unknown vehicle is 404 before the mileage rule is looked at', async () => {
      assertError(await request(app).patch('/vehicles/missing').send({ mileage: 0 }), 404);
    });

    test('another vehicle\'s mileage is not compared', async () => {
      await createVehicle({ name: 'High', mileage: 500000 });
      const low = await createVehicle({ name: 'Low', mileage: 100 });

      const res = await request(app).patch(`/vehicles/${low.id}`).send({ mileage: 200 });

      assert.strictEqual(res.status, 200);
    });
  });

  test('ignores id and unknown fields in the body', async () => {
    const v = await createVehicle();

    const res = await request(app)
      .patch(`/vehicles/${v.id}`)
      .send({ id: 'hijacked', color: 'red', vehicleId: 'x', name: 'Renamed' });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { ...v, name: 'Renamed' });
    assert.deepStrictEqual(await store.getVehicle(v.id), res.body);
    assert.strictEqual(await store.getVehicle('hijacked'), null);
    assert.strictEqual((await store.listVehicles()).length, 1);
  });

  test('a body with only id/unknown fields is a no-op 200', async () => {
    const v = await createVehicle();

    const res = await request(app).patch(`/vehicles/${v.id}`).send({ id: 'hijacked', color: 'red' });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, v);
  });

  test('404 { error } for an unknown id', async () => {
    assertError(await request(app).patch('/vehicles/missing').send({ name: 'x' }), 404);
  });

  describe('bad request bodies change nothing', () => {
    test('malformed JSON returns 400 { error }', async () => {
      const v = await createVehicle();

      const res = await request(app)
        .patch(`/vehicles/${v.id}`)
        .set('Content-Type', 'application/json')
        .send('{"name": ');

      assertError(res, 400);
      assert.deepStrictEqual(await store.getVehicle(v.id), v);
    });

    test('missing body returns 400 { error }', async () => {
      const v = await createVehicle();

      const res = await request(app).patch(`/vehicles/${v.id}`);

      assertError(res, 400);
      assert.deepStrictEqual(await store.getVehicle(v.id), v);
    });

    for (const [label, body] of Object.entries({
      array: '[]',
      string: '"name"',
      number: '42',
      null: 'null',
    })) {
      test(`non-object body (${label}) returns 400 { error }`, async () => {
        const v = await createVehicle();

        const res = await request(app)
          .patch(`/vehicles/${v.id}`)
          .set('Content-Type', 'application/json')
          .send(body);

        assertError(res, 400);
        assert.deepStrictEqual(await store.getVehicle(v.id), v);
      });
    }
  });
});

describe('POST /vehicles/:id/mileage-correction', () => {
  const correct = (id: string, body: object) => request(app).post(`/vehicles/${id}/mileage-correction`).send(body);

  test('lowers the mileage: 200 and the whole vehicle', async () => {
    const v = await createVehicle();

    const res = await correct(v.id, { mileage: 5000, name: 'ignored', id: 'ignored' });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { ...v, mileage: 5000 });
    assert.deepStrictEqual(await store.getVehicle(v.id), res.body);
  });

  test('a mistyped done task: refused until the task is fixed, then the mileage can be corrected', async () => {
    const v = await createVehicle({ mileage: 120000 });
    const task = await request(app)
      .post(`/vehicles/${v.id}/tasks`)
      .send({
        title: 'Oil',
        category: 'maintenance',
        status: 'done',
        completedAt: '2026-12-01',
        mileageAtCompletion: 1200000,
      });
    assert.strictEqual(task.status, 201);

    const refused = await correct(v.id, { mileage: 120000 });
    assert.strictEqual(refused.status, 400);
    assert.deepStrictEqual(refused.body, {
      error: 'mileage can not be lower than 1200000, the highest mileage of a done task',
    });
    assert.strictEqual((await store.getVehicle(v.id))!.mileage, 1200000);

    const fixed = await request(app)
      .patch(`/vehicles/${v.id}/tasks/${task.body.id}`)
      .send({ mileageAtCompletion: 120000 });
    assert.strictEqual(fixed.status, 200);

    // The normal PATCH still refuses a lower mileage.
    assertError(await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 120000 }), 400);

    const res = await correct(v.id, { mileage: 120000 });
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, v);
  });

  test('400 { error } for an invalid body, and the vehicle is unchanged', async () => {
    const v = await createVehicle();
    const url = `/vehicles/${v.id}/mileage-correction`;

    for (const body of [{}, { mileage: -1 }, { mileage: '5' }, { mileage: null }, []]) {
      assertError(await correct(v.id, body), 400);
    }
    assertError(await request(app).post(url), 400);
    assertError(await request(app).post(url).set('Content-Type', 'application/json').send('{"mileage": '), 400);

    assert.deepStrictEqual(await store.getVehicle(v.id), v);
  });

  test('404 { error } for an unknown id, before the body is looked at', async () => {
    for (const body of [{ mileage: 1 }, {}]) {
      const res = await correct('missing', body);
      assert.strictEqual(res.status, 404);
      assert.deepStrictEqual(res.body, { error: 'Vehicle not found' });
    }
  });
});

describe('DELETE /vehicles/:id', () => {
  test('returns 204 with no body and removes the vehicle', async () => {
    const v = await createVehicle();

    const res = await request(app).delete(`/vehicles/${v.id}`);

    assert.strictEqual(res.status, 204);
    assert.deepStrictEqual(res.body, {});
    assert.strictEqual(await store.getVehicle(v.id), null);
    assert.strictEqual((await request(app).get(`/vehicles/${v.id}`)).status, 404);
  });

  test('only deletes the given vehicle', async () => {
    const a = await createVehicle({ name: 'A' });
    const b = await createVehicle({ name: 'B' });

    await request(app).delete(`/vehicles/${a.id}`);

    assert.deepStrictEqual(await store.listVehicles(), [b]);
  });

  test('404 { error } for an unknown id, and again after deleting', async () => {
    assertError(await request(app).delete('/vehicles/missing'), 404);

    const v = await createVehicle();
    await request(app).delete(`/vehicles/${v.id}`);
    assertError(await request(app).delete(`/vehicles/${v.id}`), 404);
  });
});

describe('GET /vehicles/:id/summary', () => {
  let car: Vehicle;
  beforeEach(async () => {
    car = await createVehicle();
  });

  const addTask = async (overrides = {}, vehicleId = car.id) => {
    const res = await request(app)
      .post(`/vehicles/${vehicleId}/tasks`)
      .send({ title: 'T', category: 'repair', ...overrides });
    assert.strictEqual(res.status, 201);
    return res.body;
  };
  const addDone = (overrides?: Body) =>
    addTask({ status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 1000, ...overrides });
  const assertSummary = async (expected: Summary, vehicleId = car.id) => {
    const res = await request(app).get(`/vehicles/${vehicleId}/summary`);
    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, expected);
  };

  test('a vehicle with no tasks -> { spent: 0, planned: 0 }', async () => {
    await assertSummary({ spent: 0, planned: 0 });
  });

  test('spent is the sum of actualCost of done tasks', async () => {
    await addDone({ actualCost: 75.5 });
    await addDone({ actualCost: 24.5 });

    await assertSummary({ spent: 100, planned: 0 });
  });

  test('planned is the sum of estimatedCost of planned and in_progress tasks', async () => {
    await addTask({ status: 'planned', estimatedCost: 80 });
    await addTask({ status: 'in_progress', estimatedCost: 20 });

    await assertSummary({ spent: 0, planned: 100 });
  });

  test('missing costs count as 0', async () => {
    await addDone();
    await addDone({ actualCost: 10 });
    await addTask();
    await addTask({ estimatedCost: 30 });

    await assertSummary({ spent: 10, planned: 30 });
  });

  test('estimatedCost of done tasks and actualCost of other tasks are ignored', async () => {
    await addDone({ estimatedCost: 500, actualCost: 1 });
    await addTask({ status: 'planned', estimatedCost: 2, actualCost: 500 });
    await addTask({ status: 'in_progress', estimatedCost: 3, actualCost: 500 });

    await assertSummary({ spent: 1, planned: 5 });
  });

  test('rounds spent to 2 decimals: 0.1 + 0.2 is 0.3', async () => {
    await addDone({ actualCost: 0.1 });
    await addDone({ actualCost: 0.2 });

    await assertSummary({ spent: 0.3, planned: 0 });
  });

  test('rounds planned to 2 decimals: 0.1 + 0.2 is 0.3', async () => {
    await addTask({ estimatedCost: 0.1 });
    await addTask({ estimatedCost: 0.2 });

    await assertSummary({ spent: 0, planned: 0.3 });
  });

  test('rounds the total, not each cost', async () => {
    await addTask({ estimatedCost: 0.004 });
    await addTask({ estimatedCost: 0.004 });

    await assertSummary({ spent: 0, planned: 0.01 });
  });

  test('a task moves from planned to spent when it is marked done', async () => {
    const task = await addTask({ estimatedCost: 80, actualCost: 75 });
    await assertSummary({ spent: 0, planned: 80 });

    const res = await request(app)
      .patch(`/vehicles/${car.id}/tasks/${task.id}`)
      .send({ status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 1000 });
    assert.strictEqual(res.status, 200);

    await assertSummary({ spent: 75, planned: 0 });
  });

  test('clearing actualCost of a done task lowers spent', async () => {
    const task = await addDone({ actualCost: 75 });
    await addDone({ actualCost: 20 });
    await assertSummary({ spent: 95, planned: 0 });

    const res = await request(app).patch(`/vehicles/${car.id}/tasks/${task.id}`).send({ actualCost: null });
    assert.strictEqual(res.status, 200);

    await assertSummary({ spent: 20, planned: 0 });
  });

  test('clearing estimatedCost of a planned task lowers planned', async () => {
    const task = await addTask({ estimatedCost: 80 });
    await addTask({ estimatedCost: 10 });
    await assertSummary({ spent: 0, planned: 90 });

    const res = await request(app).patch(`/vehicles/${car.id}/tasks/${task.id}`).send({ estimatedCost: null });
    assert.strictEqual(res.status, 200);

    await assertSummary({ spent: 0, planned: 10 });
  });

  test('a deleted task no longer counts', async () => {
    const task = await addTask({ estimatedCost: 80 });

    await request(app).delete(`/vehicles/${car.id}/tasks/${task.id}`);

    await assertSummary({ spent: 0, planned: 0 });
  });

  test('only the vehicle\'s own tasks count', async () => {
    const other = await createVehicle({ name: 'Other' });
    await addTask({ estimatedCost: 10 });
    await addTask({ estimatedCost: 999 }, other.id);
    await addDone({ actualCost: 5 });

    await assertSummary({ spent: 5, planned: 10 });
    await assertSummary({ spent: 0, planned: 999 }, other.id);
  });

  test('404 { error } for an unknown vehicle', async () => {
    assertError(await request(app).get('/vehicles/missing/summary'), 404);
  });

  test('404 { error } for a deleted vehicle', async () => {
    await request(app).delete(`/vehicles/${car.id}`);

    assertError(await request(app).get(`/vehicles/${car.id}/summary`), 404);
  });
});
