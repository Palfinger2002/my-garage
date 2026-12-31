import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createApp } from '../app.ts';
import { createStore } from '../db/store.ts';
import type { Express } from 'express';
import type { Response } from 'supertest';
import type { Store } from '../db/store.ts';
import type { Task, Vehicle } from '../types.ts';
import request from './request.ts';

// Request bodies may hold invalid values on purpose, so their overrides are loose.
type Body = Record<string, unknown>;

// Given straight to the store, which fills no defaults: these vehicles have no mileage, as before.
// The cast says it is store data anyway.
const validVehicle = (overrides: Partial<Vehicle> = {}) =>
  ({
    type: 'car',
    name: 'Daily',
    make: 'Toyota',
    model: 'Corolla',
    ...overrides,
  }) as Omit<Vehicle, 'id'>;

const validTask = (overrides = {}) => ({
  title: 'Change oil',
  category: 'maintenance',
  status: 'in_progress',
  priority: 'high',
  estimatedCost: 80,
  actualCost: 75.5,
  completedAt: '2026-12-01',
  mileageAtCompletion: 121000,
  notes: 'synthetic 5W-30',
  ...overrides,
});

let app: Express;
let store: Store;
let vehicle: Vehicle;
beforeEach(async () => {
  store = createStore();
  app = createApp(store);
  vehicle = await store.createVehicle(validVehicle());
});

const tasksUrl = (vehicleId = vehicle.id) => `/vehicles/${vehicleId}/tasks`;
const taskUrl = (taskId: string, vehicleId = vehicle.id) => `${tasksUrl(vehicleId)}/${taskId}`;

const assertError = (res: Response, status: number) => {
  assert.strictEqual(res.status, status);
  assert.strictEqual(typeof res.body.error, 'string');
  assert.ok(res.body.error.length > 0);
};

const createTask = async (overrides?: Body, vehicleId = vehicle.id): Promise<Task> => {
  const res = await request(app).post(tasksUrl(vehicleId)).send(validTask(overrides));
  assert.strictEqual(res.status, 201);
  return res.body;
};

describe('POST /vehicles/:id/tasks', () => {
  test('creates a task: 201, generated id, vehicleId from the URL, given fields, persisted', async () => {
    const res = await request(app).post(tasksUrl()).send(validTask());

    assert.strictEqual(res.status, 201);
    assert.strictEqual(typeof res.body.id, 'string');
    assert.deepStrictEqual(res.body, { ...validTask(), id: res.body.id, vehicleId: vehicle.id });
    assert.deepStrictEqual(await store.getTask(vehicle.id, res.body.id), res.body);
  });

  test('only title and category are required; status defaults to planned, priority to medium', async () => {
    const res = await request(app)
      .post(tasksUrl())
      .send({ title: 'Replace brake pads', category: 'replace' });

    assert.strictEqual(res.status, 201);
    assert.deepStrictEqual(res.body, {
      id: res.body.id,
      vehicleId: vehicle.id,
      title: 'Replace brake pads',
      category: 'replace',
      status: 'planned',
      priority: 'medium',
    });
  });

  test('accepts every category, status and priority', async () => {
    for (const category of ['repair', 'replace', 'upgrade', 'maintenance']) {
      assert.strictEqual((await request(app).post(tasksUrl()).send(validTask({ category }))).status, 201);
    }
    for (const status of ['planned', 'in_progress', 'done']) {
      assert.strictEqual((await request(app).post(tasksUrl()).send(validTask({ status }))).status, 201);
    }
    for (const priority of ['low', 'medium', 'high']) {
      assert.strictEqual((await request(app).post(tasksUrl()).send(validTask({ priority }))).status, 201);
    }
  });

  test('rejects done without completedAt or mileageAtCompletion, and stores nothing', async () => {
    const res = await request(app)
      .post(tasksUrl())
      .send({ title: 'Swap tyres', category: 'maintenance', status: 'done' });

    assertError(res, 400);
    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
  });

  describe('a done task needs completedAt and mileageAtCompletion', () => {
    const bare = { title: 'Swap tyres', category: 'maintenance', status: 'done' };

    test('missing only completedAt -> 400 naming the field, nothing stored', async () => {
      const res = await request(app).post(tasksUrl()).send({ ...bare, mileageAtCompletion: 121000 });

      assertError(res, 400);
      assert.match(res.body.error, /completedAt/);
      assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
    });

    test('missing only mileageAtCompletion -> 400 naming the field, nothing stored', async () => {
      const res = await request(app).post(tasksUrl()).send({ ...bare, completedAt: '2026-12-01' });

      assertError(res, 400);
      assert.match(res.body.error, /mileageAtCompletion/);
      assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
    });

    test('missing both -> 400, nothing stored', async () => {
      const res = await request(app).post(tasksUrl()).send(bare);

      assertError(res, 400);
      assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
    });

    test('both present -> 201, stored exactly as sent (the server fills nothing in)', async () => {
      const body = { ...bare, completedAt: '2026-12-01', mileageAtCompletion: 121000 };

      const res = await request(app).post(tasksUrl()).send(body);

      assert.strictEqual(res.status, 201);
      assert.deepStrictEqual(res.body, { ...body, id: res.body.id, vehicleId: vehicle.id, priority: 'medium' });
    });

    test('mileageAtCompletion 0 counts as present', async () => {
      const res = await request(app)
        .post(tasksUrl())
        .send({ ...bare, completedAt: '2026-12-01', mileageAtCompletion: 0 });

      assert.strictEqual(res.status, 201);
      assert.strictEqual(res.body.mileageAtCompletion, 0);
    });

    test('planned and in_progress tasks do not need either field', async () => {
      for (const status of ['planned', 'in_progress']) {
        const res = await request(app).post(tasksUrl()).send({ ...bare, status });

        assert.strictEqual(res.status, 201, status);
        assert.strictEqual('completedAt' in res.body, false);
        assert.strictEqual('mileageAtCompletion' in res.body, false);
      }
    });

    test('a rejected task leaves the vehicle mileage alone', async () => {
      const before = await store.getVehicle(vehicle.id);

      await request(app).post(tasksUrl()).send({ ...bare, mileageAtCompletion: 999999 });

      assert.deepStrictEqual(await store.getVehicle(vehicle.id), before);
    });
  });

  test('ignores id, vehicleId and unknown fields in the body', async () => {
    const other = await store.createVehicle(validVehicle({ name: 'Other' }));

    const res = await request(app)
      .post(tasksUrl())
      .send(validTask({ id: 'my-own-id', vehicleId: other.id, color: 'red' }));

    assert.strictEqual(res.status, 201);
    assert.notStrictEqual(res.body.id, 'my-own-id');
    assert.strictEqual(res.body.vehicleId, vehicle.id);
    assert.strictEqual('color' in res.body, false);
    assert.deepStrictEqual(res.body, { ...validTask(), id: res.body.id, vehicleId: vehicle.id });
    assert.deepStrictEqual(await store.listTasks(other.id), []);
    assert.strictEqual(await store.getTask(vehicle.id, 'my-own-id'), null);
  });

  describe('400 { error } for invalid input, and nothing is stored', () => {
    const cases = {
      'missing title': { title: undefined },
      'empty title': { title: '' },
      'blank title': { title: '   ' },
      'non-string title': { title: 5 },
      'missing category': { category: undefined },
      'unknown category': { category: 'wash' },
      'non-string category': { category: 1 },
      'unknown status': { status: 'finished' },
      'null status': { status: null },
      'unknown priority': { priority: 'urgent' },
      'null priority': { priority: null },
      'string estimatedCost': { estimatedCost: '80' },
      'negative estimatedCost': { estimatedCost: -1 },
      'null estimatedCost': { estimatedCost: null },
      'string actualCost': { actualCost: '75' },
      'negative actualCost': { actualCost: -0.01 },
      'string mileageAtCompletion': { mileageAtCompletion: '121000' },
      'negative mileageAtCompletion': { mileageAtCompletion: -1 },
      'non-string completedAt': { completedAt: 20261201 },
      'null completedAt': { completedAt: null },
      'empty completedAt': { completedAt: '' },
      'non-date completedAt': { completedAt: 'yesterday' },
      'impossible date completedAt': { completedAt: '2026-02-30' },
      'non-string notes': { notes: 123 },
      'null notes': { notes: null },
    };

    for (const [label, overrides] of Object.entries(cases)) {
      test(label, async () => {
        const res = await request(app).post(tasksUrl()).send(validTask(overrides));

        assertError(res, 400);
        assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
      });
    }
  });

  test('accepts zero costs and zero mileageAtCompletion, and empty notes', async () => {
    const res = await request(app)
      .post(tasksUrl())
      .send(validTask({ estimatedCost: 0, actualCost: 0, mileageAtCompletion: 0, notes: '' }));

    assert.strictEqual(res.status, 201);
  });

  describe('completedAt', () => {
    const accepted = [
      '2026-12-01',
      '2024-02-29', // leap day
      '2026-12-01T10:30:00Z',
      '2026-12-01T10:30:00.123Z',
      '2026-12-01T10:30:00+02:00',
      '2026-12-01T10:30:00-05:30',
      '2026-12-01T10:30Z',
      new Date('2026-12-01T10:30:00Z').toISOString(),
    ];
    for (const completedAt of accepted) {
      test(`accepts ${completedAt} and stores it as given`, async () => {
        const res = await request(app).post(tasksUrl()).send(validTask({ completedAt }));

        assert.strictEqual(res.status, 201);
        assert.strictEqual(res.body.completedAt, completedAt);
      });
    }

    const rejected = [
      '2026-02-30',
      '2026-02-29', // 2026 is not a leap year
      '2026-04-31',
      '2026-13-01',
      '2026-00-10',
      '2026-12-00',
      '2026-12-32',
      '2026-02-30T10:00:00Z',
      '2026-12-01T24:00:00Z',
      '2026-12-01T10:60:00Z',
      '2026-12-01T10:00:60Z',
      '2026-12-01T10:00:00', // timestamp without timezone
      '2026-12-01 10:00:00Z',
      '2026-1-1',
      '12/01/2026',
      'Dec 1, 2026',
      '2026-12-01T',
      'not a date',
      ' 2026-12-01',
    ];
    for (const completedAt of rejected) {
      test(`rejects ${JSON.stringify(completedAt)}`, async () => {
        const res = await request(app).post(tasksUrl()).send(validTask({ completedAt }));

        assertError(res, 400);
        assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
      });
    }
  });

  describe('bad request bodies', () => {
    test('malformed JSON returns 400 { error }', async () => {
      const res = await request(app)
        .post(tasksUrl())
        .set('Content-Type', 'application/json')
        .send('{"title": ');

      assertError(res, 400);
      assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
    });

    test('missing body returns 400 { error }', async () => {
      assertError(await request(app).post(tasksUrl()), 400);
    });

    for (const [label, body] of Object.entries({ array: '[]', string: '"x"', number: '42', null: 'null' })) {
      test(`non-object body (${label}) returns 400 { error }`, async () => {
        const res = await request(app)
          .post(tasksUrl())
          .set('Content-Type', 'application/json')
          .send(body);

        assertError(res, 400);
        assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
      });
    }
  });
});

describe('GET /vehicles/:id/tasks', () => {
  test('returns 200 and [] when the vehicle has no tasks', async () => {
    const res = await request(app).get(tasksUrl());

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, []);
  });

  test('returns only this vehicle\'s tasks', async () => {
    const other = await store.createVehicle(validVehicle({ name: 'Other' }));
    const a = await createTask({ title: 'A' });
    const b = await createTask({ title: 'B' });
    await createTask({ title: 'C' }, other.id);

    const res = await request(app).get(tasksUrl());

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, [a, b]);
  });
});

describe('GET /vehicles/:id/tasks/:taskId', () => {
  test('returns the task', async () => {
    const t = await createTask();

    const res = await request(app).get(taskUrl(t.id));

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, t);
  });

  test('404 { error } for an unknown task id', async () => {
    assertError(await request(app).get(taskUrl('missing')), 404);
  });
});

describe('PATCH /vehicles/:id/tasks/:taskId', () => {
  test('updates only the sent fields and persists them', async () => {
    const t = await createTask();

    const res = await request(app)
      .patch(taskUrl(t.id))
      .send({ title: 'Renamed', actualCost: 90 });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { ...t, title: 'Renamed', actualCost: 90 });
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), res.body);
  });

  test('does not reset status or priority to their defaults when they are not sent', async () => {
    const t = await createTask({ status: 'in_progress', priority: 'high' });

    const res = await request(app).patch(taskUrl(t.id)).send({ notes: 'updated' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.status, 'in_progress');
    assert.strictEqual(res.body.priority, 'high');
    assert.strictEqual((await store.getTask(vehicle.id, t.id))!.status, 'in_progress');
    assert.strictEqual((await store.getTask(vehicle.id, t.id))!.priority, 'high');
  });

  test('validates only the fields that were sent (required fields are not demanded)', async () => {
    const t = await createTask();

    for (const patch of [{ notes: 'x' }, { status: 'done' }, { priority: 'low' }, { category: 'repair' }, {}]) {
      const res = await request(app).patch(taskUrl(t.id)).send(patch);
      assert.strictEqual(res.status, 200, JSON.stringify(patch));
    }
  });

  test('an empty patch {} changes nothing and returns the task', async () => {
    const t = await createTask();

    const res = await request(app).patch(taskUrl(t.id)).send({});

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, t);
  });

  test('status can be set to any valid value, in any order', async () => {
    const t = await createTask({ status: 'planned' });

    for (const status of ['done', 'planned', 'in_progress', 'done', 'in_progress', 'planned']) {
      const res = await request(app).patch(taskUrl(t.id)).send({ status });

      assert.strictEqual(res.status, 200, status);
      assert.strictEqual(res.body.status, status);
      assert.strictEqual((await store.getTask(vehicle.id, t.id))!.status, status);
    }
  });

  test('status can not be set to done without completedAt or mileageAtCompletion, and the task is unchanged', async () => {
    const t = await request(app)
      .post(tasksUrl())
      .send({ title: 'Swap tyres', category: 'maintenance' });

    const res = await request(app).patch(taskUrl(t.body.id)).send({ status: 'done' });

    assertError(res, 400);
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.body.id), t.body);
  });

  describe('a done task needs completedAt and mileageAtCompletion', () => {
    const bareTask = async (overrides = {}) => {
      const res = await request(app)
        .post(tasksUrl())
        .send({ title: 'Swap tyres', category: 'maintenance', ...overrides });
      assert.strictEqual(res.status, 201);
      return res.body;
    };

    test('patch with only completedAt -> 400 naming mileageAtCompletion, task unchanged', async () => {
      const t = await bareTask();

      const res = await request(app).patch(taskUrl(t.id)).send({ status: 'done', completedAt: '2026-12-01' });

      assertError(res, 400);
      assert.match(res.body.error, /mileageAtCompletion/);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });

    test('patch with only mileageAtCompletion -> 400 naming completedAt, task unchanged', async () => {
      const t = await bareTask();

      const res = await request(app).patch(taskUrl(t.id)).send({ status: 'done', mileageAtCompletion: 121000 });

      assertError(res, 400);
      assert.match(res.body.error, /completedAt/);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });

    test('patch with both -> 200, stored exactly as sent', async () => {
      const t = await bareTask();

      const res = await request(app)
        .patch(taskUrl(t.id))
        .send({ status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 0 });

      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(res.body, { ...t, status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 0 });
    });

    test('fields already on the task count: {status:"done"} alone is enough', async () => {
      const t = await createTask({ status: 'planned' });

      const res = await request(app).patch(taskUrl(t.id)).send({ status: 'done' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, 'done');
      assert.strictEqual(res.body.completedAt, t.completedAt);
      assert.strictEqual(res.body.mileageAtCompletion, t.mileageAtCompletion);
    });

    test('a task that already has one field only needs the other', async () => {
      const t = await bareTask({ completedAt: '2026-12-01' });

      const res = await request(app).patch(taskUrl(t.id)).send({ status: 'done', mileageAtCompletion: 5 });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.completedAt, '2026-12-01');
      assert.strictEqual(res.body.mileageAtCompletion, 5);
    });

    test('a bare done-less task can still get completedAt alone (it is not done)', async () => {
      const t = await bareTask();

      const res = await request(app).patch(taskUrl(t.id)).send({ completedAt: '2026-12-01' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.completedAt, '2026-12-01');
    });

    test('a bare in_progress task can be edited without either field', async () => {
      const t = await bareTask({ status: 'in_progress' });

      const res = await request(app).patch(taskUrl(t.id)).send({ title: 'Renamed' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.title, 'Renamed');
    });

    test('editing other fields of a done task keeps its completedAt and needs nothing extra', async () => {
      const t = await createTask({ status: 'done' });

      const res = await request(app).patch(taskUrl(t.id)).send({ notes: 'still fine' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual(res.body.status, 'done');
      assert.strictEqual(res.body.completedAt, t.completedAt);
    });

    test('a rejected patch leaves the vehicle mileage alone', async () => {
      const t = await bareTask();
      const before = await store.getVehicle(vehicle.id);

      await request(app).patch(taskUrl(t.id)).send({ status: 'done', mileageAtCompletion: 999999 });

      assert.deepStrictEqual(await store.getVehicle(vehicle.id), before);
    });

    test('404 for an unknown task comes before the done rule', async () => {
      assertError(await request(app).patch(taskUrl('missing')).send({ status: 'done' }), 404);
    });

    test('a field error is reported as such, even when marking done', async () => {
      const t = await bareTask();

      const res = await request(app)
        .patch(taskUrl(t.id))
        .send({ status: 'done', completedAt: 'yesterday', mileageAtCompletion: 1 });

      assertError(res, 400);
      assert.match(res.body.error, /completedAt must be an ISO date/);
    });
  });

  test('a done task can still be edited', async () => {
    const t = await createTask({ status: 'done' });

    const res = await request(app).patch(taskUrl(t.id)).send({ title: 'Edited after done', priority: 'low' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.title, 'Edited after done');
    assert.strictEqual(res.body.status, 'done');
  });

  test('completedAt and mileageAtCompletion can be set when marking done', async () => {
    const t = await request(app)
      .post(tasksUrl())
      .send({ title: 'Swap tyres', category: 'maintenance' });

    const res = await request(app).patch(taskUrl(t.body.id)).send({
      status: 'done',
      completedAt: '2026-12-01T10:30:00Z',
      mileageAtCompletion: 121500,
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.completedAt, '2026-12-01T10:30:00Z');
    assert.strictEqual(res.body.mileageAtCompletion, 121500);
  });

  describe('completedAt', () => {
    for (const completedAt of ['2026-12-01', '2026-12-01T10:30:00.000Z']) {
      test(`accepts ${completedAt}`, async () => {
        const t = await createTask({ completedAt: undefined });

        const res = await request(app).patch(taskUrl(t.id)).send({ completedAt });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.completedAt, completedAt);
      });
    }

    // null is not here: on PATCH it removes completedAt (see "null removes an optional field").
    for (const completedAt of ['2026-02-30', '2026-13-01', 'yesterday', 20261201]) {
      test(`rejects ${JSON.stringify(completedAt)} and changes nothing`, async () => {
        const t = await createTask();

        const res = await request(app).patch(taskUrl(t.id)).send({ completedAt });

        assertError(res, 400);
        assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
      });
    }
  });

  describe('400 { error } for an invalid patch, and the task is unchanged', () => {
    const cases = {
      'empty title': { title: '' },
      'non-string title': { title: 1 },
      'null title': { title: null },
      'unknown category': { category: 'wash' },
      'null category': { category: null },
      'unknown status': { status: 'finished' },
      'null status': { status: null },
      'unknown priority': { priority: 'urgent' },
      'null priority': { priority: null },
      'negative estimatedCost': { estimatedCost: -1 },
      'string actualCost': { actualCost: '5' },
      'negative mileageAtCompletion': { mileageAtCompletion: -1 },
      'non-string notes': { notes: 5 },
    };

    for (const [label, patch] of Object.entries(cases)) {
      test(label, async () => {
        const t = await createTask();

        const res = await request(app).patch(taskUrl(t.id)).send(patch);

        assertError(res, 400);
        assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
      });
    }

    test('a patch mixing valid and invalid fields applies none of them', async () => {
      const t = await createTask();

      const res = await request(app).patch(taskUrl(t.id)).send({ title: 'Renamed', status: 'bogus' });

      assertError(res, 400);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });
  });

  describe('null removes an optional field', () => {
    const CLEARABLE = ['estimatedCost', 'actualCost', 'completedAt', 'mileageAtCompletion', 'notes'] as const;

    for (const field of CLEARABLE) {
      test(`{ ${field}: null } -> 200, ${field} is gone from the response and the store`, async () => {
        const t = await createTask(); // in_progress, every field set

        const res = await request(app).patch(taskUrl(t.id)).send({ [field]: null });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(field in res.body, false);
        const { [field]: removed, ...rest } = t;
        assert.deepStrictEqual(res.body, rest);
        assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), rest);
      });
    }

    test('clearing a field that is not set -> 200, no change', async () => {
      const t = await createTask({ notes: undefined });

      const res = await request(app).patch(taskUrl(t.id)).send({ notes: null });

      assert.strictEqual(res.status, 200);
      assert.deepStrictEqual(res.body, t);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });

    test('clearing and setting in one patch applies both', async () => {
      const t = await createTask();

      const res = await request(app).patch(taskUrl(t.id)).send({ notes: null, title: 'Renamed' });

      assert.strictEqual(res.status, 200);
      assert.strictEqual('notes' in res.body, false);
      assert.strictEqual(res.body.title, 'Renamed');
    });

    test('a valid clear with an invalid field -> 400, nothing applied', async () => {
      const t = await createTask();

      const res = await request(app).patch(taskUrl(t.id)).send({ notes: null, title: '' });

      assertError(res, 400);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });

    describe('the done rule is checked after the change', () => {
      for (const field of ['completedAt', 'mileageAtCompletion']) {
        test(`done task, { ${field}: null } -> 400 naming ${field}, task unchanged`, async () => {
          const t = await createTask({ status: 'done' });

          const res = await request(app).patch(taskUrl(t.id)).send({ [field]: null });

          assertError(res, 400);
          assert.match(res.body.error, new RegExp(`${field} is required when status is done`));
          assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
        });
      }

      test('done task, { status: "planned", completedAt: null } -> 200, completedAt removed', async () => {
        const t = await createTask({ status: 'done' });

        const res = await request(app).patch(taskUrl(t.id)).send({ status: 'planned', completedAt: null });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.status, 'planned');
        assert.strictEqual('completedAt' in res.body, false);
      });

      test('planned task, { status: "done", completedAt: null, mileageAtCompletion: 5 } -> 400, unchanged', async () => {
        const t = await createTask({ status: 'planned' });

        const res = await request(app)
          .patch(taskUrl(t.id))
          .send({ status: 'done', completedAt: null, mileageAtCompletion: 5 });

        assertError(res, 400);
        assert.match(res.body.error, /completedAt is required when status is done/);
        assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
      });

      test('done task: actualCost and notes can be cleared (not part of the rule)', async () => {
        const t = await createTask({ status: 'done' });

        const res = await request(app).patch(taskUrl(t.id)).send({ actualCost: null, notes: null });

        assert.strictEqual(res.status, 200);
        assert.strictEqual(res.body.status, 'done');
        assert.strictEqual('actualCost' in res.body, false);
        assert.strictEqual('notes' in res.body, false);
      });
    });
  });

  test('ignores id, vehicleId and unknown fields in the body', async () => {
    const other = await store.createVehicle(validVehicle({ name: 'Other' }));
    const t = await createTask();

    const res = await request(app)
      .patch(taskUrl(t.id))
      .send({ id: 'hijacked', vehicleId: other.id, color: 'red', title: 'Renamed' });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, { ...t, title: 'Renamed' });
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), res.body);
    assert.strictEqual(await store.getTask(vehicle.id, 'hijacked'), null);
    assert.deepStrictEqual(await store.listTasks(other.id), []);
  });

  test('a body with only id/vehicleId/unknown fields is a no-op 200', async () => {
    const other = await store.createVehicle(validVehicle({ name: 'Other' }));
    const t = await createTask();

    const res = await request(app)
      .patch(taskUrl(t.id))
      .send({ id: 'hijacked', vehicleId: other.id, color: 'red' });

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, t);
  });

  test('404 { error } for an unknown task id', async () => {
    assertError(await request(app).patch(taskUrl('missing')).send({ title: 'x' }), 404);
  });

  describe('bad request bodies change nothing', () => {
    test('malformed JSON returns 400 { error }', async () => {
      const t = await createTask();

      const res = await request(app)
        .patch(taskUrl(t.id))
        .set('Content-Type', 'application/json')
        .send('{"title": ');

      assertError(res, 400);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });

    test('missing body returns 400 { error }', async () => {
      const t = await createTask();

      assertError(await request(app).patch(taskUrl(t.id)), 400);
      assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    });

    for (const [label, body] of Object.entries({ array: '[]', string: '"x"', number: '42', null: 'null' })) {
      test(`non-object body (${label}) returns 400 { error }`, async () => {
        const t = await createTask();

        const res = await request(app)
          .patch(taskUrl(t.id))
          .set('Content-Type', 'application/json')
          .send(body);

        assertError(res, 400);
        assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
      });
    }
  });
});

describe('DELETE /vehicles/:id/tasks/:taskId', () => {
  test('returns 204 with no body and removes the task', async () => {
    const t = await createTask();

    const res = await request(app).delete(taskUrl(t.id));

    assert.strictEqual(res.status, 204);
    assert.deepStrictEqual(res.body, {});
    assert.strictEqual(await store.getTask(vehicle.id, t.id), null);
    assert.strictEqual((await request(app).get(taskUrl(t.id))).status, 404);
  });

  test('only deletes the given task, and not the vehicle', async () => {
    const a = await createTask({ title: 'A' });
    const b = await createTask({ title: 'B' });

    await request(app).delete(taskUrl(a.id));

    assert.deepStrictEqual(await store.listTasks(vehicle.id), [b]);
    assert.deepStrictEqual(await store.getVehicle(vehicle.id), vehicle);
  });

  test('404 { error } for an unknown task id, and again after deleting', async () => {
    assertError(await request(app).delete(taskUrl('missing')), 404);

    const t = await createTask();
    await request(app).delete(taskUrl(t.id));
    assertError(await request(app).delete(taskUrl(t.id)), 404);
  });
});

describe('unknown vehicle returns 404 { error } on every task endpoint', () => {
  const real = async () => (await store.createTask(vehicle.id, { title: 'T', category: 'repair', status: 'planned', priority: 'low' }))!;

  test('POST', async () => {
    assertError(await request(app).post(tasksUrl('missing')).send(validTask()), 404);
  });

  test('POST with an invalid body is still 404', async () => {
    assertError(await request(app).post(tasksUrl('missing')).send({}), 404);
  });

  test('GET list', async () => {
    assertError(await request(app).get(tasksUrl('missing')), 404);
  });

  test('GET one', async () => {
    assertError(await request(app).get(taskUrl((await real()).id, 'missing')), 404);
  });

  test('PATCH', async () => {
    assertError(await request(app).patch(taskUrl((await real()).id, 'missing')).send({ title: 'x' }), 404);
  });

  test('PATCH with an invalid body is still 404', async () => {
    assertError(await request(app).patch(taskUrl((await real()).id, 'missing')).send({ status: 'bogus' }), 404);
  });

  test('DELETE', async () => {
    assertError(await request(app).delete(taskUrl((await real()).id, 'missing')), 404);
  });

  test('a deleted vehicle\'s task endpoints return 404', async () => {
    const t = await real();
    await request(app).delete(`/vehicles/${vehicle.id}`);

    assertError(await request(app).get(tasksUrl()), 404);
    assertError(await request(app).post(tasksUrl()).send(validTask()), 404);
    assertError(await request(app).get(taskUrl(t.id)), 404);
  });
});

describe('tasks are scoped to their own vehicle', () => {
  let other: Vehicle;
  let taskOfOther: Task;
  beforeEach(async () => {
    other = await store.createVehicle(validVehicle({ name: 'Other' }));
    taskOfOther = await createTask({ title: 'Task of other' }, other.id);
  });

  test('GET through another vehicle\'s URL returns 404', async () => {
    assertError(await request(app).get(taskUrl(taskOfOther.id, vehicle.id)), 404);
  });

  test('PATCH through another vehicle\'s URL returns 404 and changes nothing', async () => {
    const res = await request(app).patch(taskUrl(taskOfOther.id, vehicle.id)).send({ title: 'Hijacked' });

    assertError(res, 404);
    assert.deepStrictEqual(await store.getTask(other.id, taskOfOther.id), taskOfOther);
    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
  });

  test('PATCH through another vehicle\'s URL with an invalid body is still 404', async () => {
    assertError(await request(app).patch(taskUrl(taskOfOther.id, vehicle.id)).send({ status: 'bogus' }), 404);
  });

  test('DELETE through another vehicle\'s URL returns 404 and deletes nothing', async () => {
    assertError(await request(app).delete(taskUrl(taskOfOther.id, vehicle.id)), 404);
    assert.deepStrictEqual(await store.getTask(other.id, taskOfOther.id), taskOfOther);
  });

  test('the task is still reachable through its own vehicle', async () => {
    const res = await request(app).get(taskUrl(taskOfOther.id, other.id));

    assert.strictEqual(res.status, 200);
    assert.deepStrictEqual(res.body, taskOfOther);
  });
});

describe('deleting a vehicle removes its tasks, not other vehicles\' tasks', () => {
  test('cascade through the API', async () => {
    const other = await store.createVehicle(validVehicle({ name: 'Other' }));
    await createTask({ title: 'Mine' });
    const keep = await createTask({ title: 'Theirs' }, other.id);

    assert.strictEqual((await request(app).delete(`/vehicles/${vehicle.id}`)).status, 204);

    assert.deepStrictEqual((await request(app).get(tasksUrl(other.id))).body, [keep]);
  });
});

describe('saving a task as done raises the vehicle mileage', () => {
  let car: Vehicle;
  beforeEach(async () => {
    car = await store.createVehicle(validVehicle({ mileage: 120000 }));
  });
  const post = (overrides?: Body) => request(app).post(tasksUrl(car.id)).send(validTask(overrides));
  const patch = (taskId: string, body: Body) => request(app).patch(taskUrl(taskId, car.id)).send(body);
  const mileage = async () => (await request(app).get(`/vehicles/${car.id}`)).body.mileage;

  test('POST done above the vehicle mileage raises it (seen via GET /vehicles/:id)', async () => {
    const res = await post({ status: 'done', mileageAtCompletion: 125000 });

    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.body.mileageAtCompletion, 125000);
    assert.strictEqual(await mileage(), 125000);
  });

  test('POST done at an equal or lower mileage is allowed and changes nothing', async () => {
    assert.strictEqual((await post({ status: 'done', mileageAtCompletion: 120000 })).status, 201);
    const low = await post({ status: 'done', mileageAtCompletion: 90000 });

    assert.strictEqual(low.status, 201);
    assert.strictEqual(low.body.mileageAtCompletion, 90000);
    assert.strictEqual(await mileage(), 120000);
  });

  test('POST done with mileageAtCompletion 0 is allowed and changes nothing', async () => {
    assert.strictEqual((await post({ status: 'done', mileageAtCompletion: 0 })).status, 201);
    assert.strictEqual(await mileage(), 120000);
  });

  test('PATCH to done above the vehicle mileage raises it', async () => {
    const t = (await post({ status: 'planned', mileageAtCompletion: 130000 })).body;
    assert.strictEqual(await mileage(), 120000);

    const res = await patch(t.id, { status: 'done' });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(await mileage(), 130000);
  });

  test('PATCH to done below the vehicle mileage changes nothing', async () => {
    const t = (await post({ status: 'in_progress', mileageAtCompletion: 50000 })).body;

    assert.strictEqual((await patch(t.id, { status: 'done' })).status, 200);
    assert.strictEqual(await mileage(), 120000);
  });

  test('PATCH raising the mileageAtCompletion of a done task raises the vehicle', async () => {
    const t = (await post({ status: 'done', mileageAtCompletion: 121000 })).body;

    await patch(t.id, { mileageAtCompletion: 160000 });

    assert.strictEqual(await mileage(), 160000);
  });

  test('planned and in_progress tasks never change the vehicle mileage', async () => {
    await post({ status: 'planned', mileageAtCompletion: 999999 });
    const t = (await post({ status: 'in_progress', mileageAtCompletion: 999999 })).body;
    await patch(t.id, { mileageAtCompletion: 888888 });

    assert.strictEqual(await mileage(), 120000);
  });

  test('with several done tasks the highest wins', async () => {
    await post({ status: 'done', mileageAtCompletion: 130000 });
    await post({ status: 'done', mileageAtCompletion: 125000 });
    await post({ status: 'done', mileageAtCompletion: 140000 });

    assert.strictEqual(await mileage(), 140000);
  });

  test('another vehicle is untouched', async () => {
    const other = await store.createVehicle(validVehicle({ name: 'Other', mileage: 7 }));

    await post({ status: 'done', mileageAtCompletion: 125000 });

    assert.strictEqual((await store.getVehicle(other.id))!.mileage, 7);
  });

  test('a rejected done task (400) does not raise the vehicle mileage', async () => {
    const res = await request(app)
      .post(tasksUrl(car.id))
      .send({ title: 'x', category: 'repair', status: 'done', mileageAtCompletion: 999999 });

    assertError(res, 400);
    assert.strictEqual(await mileage(), 120000);
  });

  test('editing a done task without touching its mileage changes nothing', async () => {
    const t = (await post({ status: 'done', mileageAtCompletion: 125000 })).body;

    await patch(t.id, { title: 'Renamed' });

    assert.strictEqual(await mileage(), 125000);
  });

  test('moving a task back from done, or deleting it, does not lower the vehicle mileage', async () => {
    const t = (await post({ status: 'done', mileageAtCompletion: 125000 })).body;

    await patch(t.id, { status: 'planned' });
    assert.strictEqual(await mileage(), 125000);

    await request(app).delete(taskUrl(t.id, car.id));
    assert.strictEqual(await mileage(), 125000);
  });

  test('clearing mileageAtCompletion (moving back from done) does not lower the vehicle mileage', async () => {
    const t = (await post({ status: 'done', mileageAtCompletion: 125000 })).body;

    const res = await patch(t.id, { status: 'planned', mileageAtCompletion: null });

    assert.strictEqual(res.status, 200);
    assert.strictEqual('mileageAtCompletion' in res.body, false);
    assert.strictEqual(await mileage(), 125000);
  });

  test('the raised mileage is then the floor for a vehicle PATCH', async () => {
    await post({ status: 'done', mileageAtCompletion: 125000 });

    assertError(await request(app).patch(`/vehicles/${car.id}`).send({ mileage: 120000 }), 400);
    assert.strictEqual((await request(app).patch(`/vehicles/${car.id}`).send({ mileage: 125000 })).status, 200);
  });
});

describe('completedAt in the future', () => {
  const FUTURE = { error: 'completedAt can not be in the future' };
  // The date in UTC, some days from now.
  const dayFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  test('POST returns 400 and stores nothing, for every status', async () => {
    for (const status of ['planned', 'in_progress', 'done']) {
      const res = await request(app).post(tasksUrl()).send(validTask({ status, completedAt: dayFromNow(3) }));

      assert.strictEqual(res.status, 400);
      assert.deepStrictEqual(res.body, FUTURE);
    }
    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
    assert.deepStrictEqual(await store.getVehicle(vehicle.id), vehicle);
  });

  test('PATCH returns 400 and changes nothing', async () => {
    const t = await createTask();

    const res = await request(app).patch(taskUrl(t.id)).send({ title: 'New', completedAt: dayFromNow(3) });

    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual(res.body, FUTURE);
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
  });

  test('tomorrow is accepted on POST and PATCH', async () => {
    const completedAt = dayFromNow(1);
    const t = await createTask({ completedAt });
    assert.strictEqual(t.completedAt, completedAt);

    const res = await request(app).patch(taskUrl(t.id)).send({ completedAt });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.completedAt, completedAt);
  });

  test('a task saved with a future date before this rule can still be edited, and the date removed', async () => {
    const completedAt = dayFromNow(30);
    const t = (await store.createTask(vehicle.id, { ...validTask(), completedAt } as Omit<Task, 'id' | 'vehicleId'>))!;

    const edited = await request(app).patch(taskUrl(t.id)).send({ notes: 'edited' });
    assert.strictEqual(edited.status, 200);
    assert.strictEqual(edited.body.completedAt, completedAt);

    const removed = await request(app).patch(taskUrl(t.id)).send({ completedAt: null });
    assert.strictEqual(removed.status, 200);
    assert.strictEqual('completedAt' in removed.body, false);
  });
});
