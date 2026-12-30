// The vehicle rules, checked directly on the service: no HTTP. The store is the real one.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createStore } from '../../db/store.ts';
import type { Store } from '../../db/store.ts';
import { NotFoundError, RuleError } from '../../services/errors.ts';
import { createVehicleService } from '../../services/vehicles.ts';
import type { VehicleService } from '../../services/vehicles.ts';
import type { Task } from '../../types.ts';

const body = { type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla' };

// assert.rejects with these checks both the class and the exact text.
const notFound = (err: unknown) => {
  assert.ok(err instanceof NotFoundError);
  assert.strictEqual(err.message, 'Vehicle not found');
  return true;
};
const ruleBroken = (message: string) => (err: unknown) => {
  assert.ok(err instanceof RuleError);
  assert.strictEqual(err.message, message);
  return true;
};

let store: Store;
let vehicles: VehicleService;
beforeEach(() => {
  store = createStore();
  vehicles = createVehicleService(store);
});

describe('create', () => {
  test('saves the vehicle, mileage defaults to 0', async () => {
    const vehicle = await vehicles.create(body);

    assert.deepStrictEqual(vehicle, { ...body, id: vehicle.id, mileage: 0 });
    assert.deepStrictEqual(await store.getVehicle(vehicle.id), vehicle);
  });

  test('refuses an invalid body and saves nothing', async () => {
    await assert.rejects(vehicles.create({ ...body, name: '' }), ruleBroken('name must be a non-empty string'));
    await assert.rejects(vehicles.create(undefined), ruleBroken('Request body must be a JSON object'));

    assert.deepStrictEqual(await store.listVehicles(), []);
  });
});

describe('list, get and remove', () => {
  test('list returns all vehicles in the order of creation', async () => {
    assert.deepStrictEqual(await vehicles.list(), []);

    const a = await vehicles.create({ ...body, name: 'A' });
    const b = await vehicles.create({ ...body, name: 'B' });

    assert.deepStrictEqual(await vehicles.list(), [a, b]);
  });

  test('get returns the vehicle', async () => {
    const vehicle = await vehicles.create(body);

    assert.deepStrictEqual(await vehicles.get(vehicle.id), vehicle);
  });

  test('remove deletes the vehicle', async () => {
    const { id } = await vehicles.create(body);

    await vehicles.remove(id);

    assert.strictEqual(await store.getVehicle(id), null);
  });
});

describe('an unknown vehicle is reported as not found', () => {
  test('by get, summary and remove', async () => {
    await assert.rejects(vehicles.get('missing'), notFound);
    await assert.rejects(vehicles.summary('missing'), notFound);
    await assert.rejects(vehicles.remove('missing'), notFound);
  });

  test('by update, even when the body is invalid', async () => {
    await assert.rejects(vehicles.update('missing', { name: 'x' }), notFound);
    await assert.rejects(vehicles.update('missing', { name: '' }), notFound);
  });

  test('by update, when the vehicle is deleted after the first check', async () => {
    const old = await vehicles.create(body);
    await vehicles.remove(old.id);
    const late = createVehicleService({ ...store, getVehicle: async () => old });

    await assert.rejects(late.update(old.id, { name: 'x' }), notFound);
  });
});

describe('update', () => {
  test('saves the patch and keeps the other fields', async () => {
    const vehicle = await vehicles.create({ ...body, year: 2015, mileage: 100 });

    const updated = await vehicles.update(vehicle.id, { name: 'Renamed', year: null });

    assert.deepStrictEqual(updated, { ...body, id: vehicle.id, name: 'Renamed', mileage: 100 });
    assert.deepStrictEqual(await store.getVehicle(vehicle.id), updated);
  });

  test('refuses an invalid body and saves nothing', async () => {
    const vehicle = await vehicles.create(body);

    await assert.rejects(
      vehicles.update(vehicle.id, { name: 'Renamed', mileage: '5' }),
      ruleBroken('mileage must be a number >= 0'),
    );

    assert.deepStrictEqual(await store.getVehicle(vehicle.id), vehicle);
  });

  test('refuses a lower mileage and saves nothing', async () => {
    const vehicle = await vehicles.create({ ...body, mileage: 100 });

    await assert.rejects(
      vehicles.update(vehicle.id, { name: 'Renamed', mileage: 99 }),
      ruleBroken('mileage can not decrease (current: 100)'),
    );

    assert.deepStrictEqual(await store.getVehicle(vehicle.id), vehicle);
  });

  test('allows an equal or higher mileage', async () => {
    const { id } = await vehicles.create({ ...body, mileage: 100 });

    assert.strictEqual((await vehicles.update(id, { mileage: 100 })).mileage, 100);
    assert.strictEqual((await vehicles.update(id, { mileage: 101 })).mileage, 101);
  });

  test('compares the mileage with the saved one, not with the one read before the lock', async () => {
    const old = await vehicles.create({ ...body, mileage: 100 });
    await vehicles.update(old.id, { mileage: 300 });
    const late = createVehicleService({ ...store, getVehicle: async () => old });

    await assert.rejects(late.update(old.id, { mileage: 200 }), ruleBroken('mileage can not decrease (current: 300)'));

    assert.strictEqual((await vehicles.get(old.id)).mileage, 300);
  });
});

describe('correctMileage', () => {
  const addTask = (id: string, mileageAtCompletion: number, status: Task['status'] = 'done') =>
    store.createTask(id, {
      title: 'T',
      category: 'repair',
      status,
      priority: 'low',
      completedAt: '2026-12-01',
      mileageAtCompletion,
    });
  const tooLow = (highest: number) =>
    ruleBroken(`mileage can not be lower than ${highest}, the highest mileage of a done task`);

  test('without done tasks any mileage is allowed, lower or higher', async () => {
    const vehicle = await vehicles.create({ ...body, mileage: 100 });
    await addTask(vehicle.id, 90, 'planned');

    assert.deepStrictEqual(await vehicles.correctMileage(vehicle.id, { mileage: 0 }), { ...vehicle, mileage: 0 });
    assert.strictEqual((await vehicles.correctMileage(vehicle.id, { mileage: 200 })).mileage, 200);
    assert.strictEqual((await vehicles.get(vehicle.id)).mileage, 200);
  });

  test('refuses a mileage below the highest done task and saves nothing', async () => {
    const vehicle = await vehicles.create({ ...body, mileage: 100 });
    await addTask(vehicle.id, 50);
    await addTask(vehicle.id, 40);

    await assert.rejects(vehicles.correctMileage(vehicle.id, { mileage: 49.9 }), tooLow(50));

    assert.deepStrictEqual(await vehicles.get(vehicle.id), vehicle);
  });

  test('allows exactly the mileage of the highest done task', async () => {
    const { id } = await vehicles.create({ ...body, mileage: 100 });
    await addTask(id, 50);

    assert.strictEqual((await vehicles.correctMileage(id, { mileage: 50 })).mileage, 50);
  });

  test('a done task at mileage 0 is a limit too, not a missing one', async () => {
    const { id } = await vehicles.create({ ...body, mileage: 100 });
    await addTask(id, 0);

    assert.strictEqual((await vehicles.correctMileage(id, { mileage: 0 })).mileage, 0);
  });

  test('refuses an invalid body', async () => {
    const { id } = await vehicles.create(body);

    await assert.rejects(vehicles.correctMileage(id, {}), ruleBroken('mileage is required'));
    await assert.rejects(vehicles.correctMileage(id, { mileage: '5' }), ruleBroken('mileage must be a number >= 0'));
  });

  test('an unknown vehicle is not found, even when the body is invalid or it was just deleted', async () => {
    await assert.rejects(vehicles.correctMileage('missing', { mileage: 1 }), notFound);
    await assert.rejects(vehicles.correctMileage('missing', {}), notFound);

    const old = await vehicles.create(body);
    await vehicles.remove(old.id);
    const late = createVehicleService({ ...store, getVehicle: async () => old });
    await assert.rejects(late.correctMileage(old.id, { mileage: 1 }), notFound);
  });
});

describe('summary', () => {
  const task = (overrides: Partial<Task>) =>
    ({ title: 'T', category: 'repair', status: 'planned', priority: 'low', ...overrides }) as const;
  const done = { status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 0 } as const;

  test('is zero without tasks', async () => {
    const { id } = await vehicles.create(body);

    assert.deepStrictEqual(await vehicles.summary(id), { spent: 0, planned: 0 });
  });

  test('spent is actualCost of done tasks, planned is estimatedCost of the others', async () => {
    const { id } = await vehicles.create(body);
    await store.createTask(id, task({ ...done, estimatedCost: 1000, actualCost: 50 }));
    await store.createTask(id, task({ status: 'planned', estimatedCost: 20, actualCost: 1000 }));
    await store.createTask(id, task({ status: 'in_progress', estimatedCost: 3 }));

    assert.deepStrictEqual(await vehicles.summary(id), { spent: 50, planned: 23 });
  });

  test('missing costs count as 0, totals are rounded to 2 decimals', async () => {
    const { id } = await vehicles.create(body);
    await store.createTask(id, task({ ...done, actualCost: 0.1 }));
    await store.createTask(id, task({ ...done, actualCost: 0.2 }));
    await store.createTask(id, task(done));
    await store.createTask(id, task({}));

    assert.deepStrictEqual(await vehicles.summary(id), { spent: 0.3, planned: 0 });
  });
});
