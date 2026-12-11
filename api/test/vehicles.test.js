const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert');
const request = require('supertest');
const { createApp } = require('../app');
const { createStore } = require('../db/store');

const validVehicle = (overrides = {}) => ({
  type: 'car',
  name: 'Daily',
  make: 'Toyota',
  model: 'Corolla',
  year: 2015,
  mileage: 120000,
  ...overrides,
});

let app;
let store;
beforeEach(() => {
  store = createStore();
  app = createApp(store);
});

const assertError = (res, status) => {
  assert.strictEqual(res.status, status);
  assert.strictEqual(typeof res.body.error, 'string');
  assert.ok(res.body.error.length > 0);
};

const createVehicle = async (overrides) => {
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
    assert.deepStrictEqual(store.getVehicle(res.body.id), res.body);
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
    assert.strictEqual(store.getVehicle('my-own-id'), null);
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
        assert.deepStrictEqual(store.listVehicles(), []);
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
      assert.deepStrictEqual(store.listVehicles(), []);
    });

    test('missing body returns 400 { error }', async () => {
      const res = await request(app).post('/vehicles');

      assertError(res, 400);
      assert.deepStrictEqual(store.listVehicles(), []);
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
        assert.deepStrictEqual(store.listVehicles(), []);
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
    assert.deepStrictEqual(store.getVehicle(v.id), res.body);
  });

  test('does not reset mileage to its default when mileage is not sent', async () => {
    const v = await createVehicle({ mileage: 120000 });

    const res = await request(app).patch(`/vehicles/${v.id}`).send({ name: 'Renamed' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.mileage, 120000);
    assert.strictEqual(store.getVehicle(v.id).mileage, 120000);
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

  describe('400 { error } for an invalid patch, and the vehicle is unchanged', () => {
    const cases = {
      'unknown type': { type: 'boat' },
      'empty name': { name: '' },
      'blank name': { name: '  ' },
      'non-string name': { name: 7 },
      'empty make': { make: '' },
      'empty model': { model: '' },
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
        assert.deepStrictEqual(store.getVehicle(v.id), v);
      });
    }

    test('a patch mixing valid and invalid fields applies none of them', async () => {
      const v = await createVehicle();

      const res = await request(app)
        .patch(`/vehicles/${v.id}`)
        .send({ name: 'Renamed', mileage: -1 });

      assertError(res, 400);
      assert.deepStrictEqual(store.getVehicle(v.id), v);
    });
  });

  describe('mileage can not decrease', () => {
    test('a lower mileage returns 400 { error } and the vehicle is unchanged', async () => {
      const v = await createVehicle({ mileage: 120000 });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 119999 });

      assertError(res, 400);
      assert.deepStrictEqual(store.getVehicle(v.id), v);
    });

    test('mileage 0 on a vehicle with mileage is rejected', async () => {
      const v = await createVehicle({ mileage: 120000 });

      assertError(await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 0 }), 400);
      assert.strictEqual(store.getVehicle(v.id).mileage, 120000);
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
      assert.strictEqual(store.getVehicle(v.id).mileage, 130000);
    });

    test('a lower mileage is rejected against the current value, not the original one', async () => {
      const v = await createVehicle({ mileage: 100 });
      await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 200 });

      assertError(await request(app).patch(`/vehicles/${v.id}`).send({ mileage: 150 }), 400);
      assert.strictEqual(store.getVehicle(v.id).mileage, 200);
    });

    test('a patch with a lower mileage and other valid fields applies none of them', async () => {
      const v = await createVehicle({ mileage: 120000 });

      const res = await request(app).patch(`/vehicles/${v.id}`).send({ name: 'Renamed', mileage: 1000 });

      assertError(res, 400);
      assert.deepStrictEqual(store.getVehicle(v.id), v);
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
    assert.deepStrictEqual(store.getVehicle(v.id), res.body);
    assert.strictEqual(store.getVehicle('hijacked'), null);
    assert.strictEqual(store.listVehicles().length, 1);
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
      assert.deepStrictEqual(store.getVehicle(v.id), v);
    });

    test('missing body returns 400 { error }', async () => {
      const v = await createVehicle();

      const res = await request(app).patch(`/vehicles/${v.id}`);

      assertError(res, 400);
      assert.deepStrictEqual(store.getVehicle(v.id), v);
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
        assert.deepStrictEqual(store.getVehicle(v.id), v);
      });
    }
  });
});

describe('DELETE /vehicles/:id', () => {
  test('returns 204 with no body and removes the vehicle', async () => {
    const v = await createVehicle();

    const res = await request(app).delete(`/vehicles/${v.id}`);

    assert.strictEqual(res.status, 204);
    assert.deepStrictEqual(res.body, {});
    assert.strictEqual(store.getVehicle(v.id), null);
    assert.strictEqual((await request(app).get(`/vehicles/${v.id}`)).status, 404);
  });

  test('only deletes the given vehicle', async () => {
    const a = await createVehicle({ name: 'A' });
    const b = await createVehicle({ name: 'B' });

    await request(app).delete(`/vehicles/${a.id}`);

    assert.deepStrictEqual(store.listVehicles(), [b]);
  });

  test('404 { error } for an unknown id, and again after deleting', async () => {
    assertError(await request(app).delete('/vehicles/missing'), 404);

    const v = await createVehicle();
    await request(app).delete(`/vehicles/${v.id}`);
    assertError(await request(app).delete(`/vehicles/${v.id}`), 404);
  });
});
