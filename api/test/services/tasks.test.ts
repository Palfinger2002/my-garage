// The task rules, checked directly on the service: no HTTP. The store is the real one.
import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createStore } from '../../db/store.ts';
import type { Store } from '../../db/store.ts';
import { NotFoundError, RuleError } from '../../services/errors.ts';
import { createTaskService } from '../../services/tasks.ts';
import type { TaskService } from '../../services/tasks.ts';
import type { Vehicle } from '../../types.ts';

const body = { title: 'Change oil', category: 'maintenance' };
const doneFields = { completedAt: '2026-12-01', mileageAtCompletion: 50 };

// assert.rejects with these checks both the class and the exact text.
const notFound = (message: string) => (err: unknown) => {
  assert.ok(err instanceof NotFoundError);
  assert.strictEqual(err.message, message);
  return true;
};
const ruleBroken = (message: string) => (err: unknown) => {
  assert.ok(err instanceof RuleError);
  assert.strictEqual(err.message, message);
  return true;
};
const COMPLETED_AT_REQUIRED = 'completedAt is required when status is done';
const MILEAGE_REQUIRED = 'mileageAtCompletion is required when status is done';

let store: Store;
let tasks: TaskService;
let vehicle: Vehicle;
beforeEach(async () => {
  store = createStore();
  tasks = createTaskService(store);
  vehicle = await store.createVehicle({ type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla', mileage: 100 });
});
const vehicleMileage = async () => (await store.getVehicle(vehicle.id))!.mileage;

describe('create', () => {
  test('saves the task, status defaults to planned and priority to medium', async () => {
    const task = await tasks.create(vehicle.id, body);

    assert.deepStrictEqual(task, {
      ...body,
      id: task.id,
      vehicleId: vehicle.id,
      status: 'planned',
      priority: 'medium',
    });
    assert.deepStrictEqual(await store.getTask(vehicle.id, task.id), task);
  });

  test('refuses an invalid body and saves nothing', async () => {
    await assert.rejects(tasks.create(vehicle.id, { ...body, title: '' }), ruleBroken('title must be a non-empty string'));
    await assert.rejects(tasks.create(vehicle.id, undefined), ruleBroken('Request body must be a JSON object'));

    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
  });

  test('refuses a done task without completedAt or mileageAtCompletion and saves nothing', async () => {
    const done = { ...body, ...doneFields, status: 'done' };

    await assert.rejects(tasks.create(vehicle.id, { ...done, completedAt: undefined }), ruleBroken(COMPLETED_AT_REQUIRED));
    await assert.rejects(tasks.create(vehicle.id, { ...done, mileageAtCompletion: undefined }), ruleBroken(MILEAGE_REQUIRED));

    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
  });

  test('accepts a done task with mileageAtCompletion 0', async () => {
    const task = await tasks.create(vehicle.id, { ...body, ...doneFields, status: 'done', mileageAtCompletion: 0 });

    assert.strictEqual(task.mileageAtCompletion, 0);
  });

  test('a done task raises the vehicle mileage, a lower one leaves it alone', async () => {
    await tasks.create(vehicle.id, { ...body, ...doneFields, status: 'done', mileageAtCompletion: 50 });
    assert.strictEqual(await vehicleMileage(), 100);

    await tasks.create(vehicle.id, { ...body, ...doneFields, status: 'done', mileageAtCompletion: 500 });
    assert.strictEqual(await vehicleMileage(), 500);
  });
});

describe('list, get and remove', () => {
  test('list returns the tasks of the vehicle in the order of creation', async () => {
    assert.deepStrictEqual(await tasks.list(vehicle.id), []);

    const a = await tasks.create(vehicle.id, { ...body, title: 'A' });
    const b = await tasks.create(vehicle.id, { ...body, title: 'B' });

    assert.deepStrictEqual(await tasks.list(vehicle.id), [a, b]);
  });

  test('get returns the task', async () => {
    const task = await tasks.create(vehicle.id, body);

    assert.deepStrictEqual(await tasks.get(vehicle.id, task.id), task);
  });

  test('remove deletes the task', async () => {
    const task = await tasks.create(vehicle.id, body);

    await tasks.remove(vehicle.id, task.id);

    assert.strictEqual(await store.getTask(vehicle.id, task.id), null);
  });
});

describe('what does not exist is reported as not found', () => {
  test('an unknown vehicle, by create and list', async () => {
    await assert.rejects(tasks.create('missing', body), notFound('Vehicle not found'));
    await assert.rejects(tasks.list('missing'), notFound('Vehicle not found'));
  });

  test('an unknown task, by get, update and remove', async () => {
    await assert.rejects(tasks.get(vehicle.id, 'missing'), notFound('Task not found'));
    await assert.rejects(tasks.update(vehicle.id, 'missing', { title: 'x' }), notFound('Task not found'));
    await assert.rejects(tasks.remove(vehicle.id, 'missing'), notFound('Task not found'));
  });

  test('an unknown task, by update, even when the body is invalid', async () => {
    await assert.rejects(tasks.update(vehicle.id, 'missing', { title: '' }), notFound('Task not found'));
  });

  test('a task of another vehicle, which stays as it was', async () => {
    const other = await store.createVehicle({ type: 'car', name: 'Other', make: 'Kia', model: 'Rio', mileage: 0 });
    const task = await tasks.create(other.id, body);

    await assert.rejects(tasks.get(vehicle.id, task.id), notFound('Task not found'));
    await assert.rejects(tasks.update(vehicle.id, task.id, { title: 'x' }), notFound('Task not found'));
    await assert.rejects(tasks.remove(vehicle.id, task.id), notFound('Task not found'));

    assert.deepStrictEqual(await store.getTask(other.id, task.id), task);
  });

  test('a task deleted after the first check of update', async () => {
    const old = await tasks.create(vehicle.id, body);
    await tasks.remove(vehicle.id, old.id);
    const late = createTaskService({ ...store, getTask: async () => old });

    await assert.rejects(late.update(vehicle.id, old.id, { title: 'x' }), notFound('Task not found'));
  });
});

describe('update', () => {
  test('saves the patch, null removes a field, the others stay', async () => {
    const task = await tasks.create(vehicle.id, { ...body, notes: 'old', estimatedCost: 10 });

    const updated = await tasks.update(vehicle.id, task.id, { title: 'Renamed', notes: null });

    const { notes, ...rest } = task;
    assert.deepStrictEqual(updated, { ...rest, title: 'Renamed' });
    assert.deepStrictEqual(await store.getTask(vehicle.id, task.id), updated);
  });

  test('refuses an invalid body and saves nothing', async () => {
    const task = await tasks.create(vehicle.id, body);

    await assert.rejects(
      tasks.update(vehicle.id, task.id, { title: 'Renamed', actualCost: -1 }),
      ruleBroken('actualCost must be a number >= 0'),
    );

    assert.deepStrictEqual(await store.getTask(vehicle.id, task.id), task);
  });

  test('refuses done without the fields it needs and saves nothing', async () => {
    const task = await tasks.create(vehicle.id, body);

    await assert.rejects(tasks.update(vehicle.id, task.id, { status: 'done' }), ruleBroken(COMPLETED_AT_REQUIRED));
    await assert.rejects(
      tasks.update(vehicle.id, task.id, { status: 'done', completedAt: '2026-12-01' }),
      ruleBroken(MILEAGE_REQUIRED),
    );

    assert.deepStrictEqual(await store.getTask(vehicle.id, task.id), task);
  });

  test('done counts the fields already saved, and raises the vehicle mileage', async () => {
    const task = await tasks.create(vehicle.id, { ...body, ...doneFields, mileageAtCompletion: 500 });
    assert.strictEqual(await vehicleMileage(), 100);

    const updated = await tasks.update(vehicle.id, task.id, { status: 'done' });

    assert.strictEqual(updated.status, 'done');
    assert.strictEqual(await vehicleMileage(), 500);
  });

  test('refuses to remove a field that a done task needs', async () => {
    const task = await tasks.create(vehicle.id, { ...body, ...doneFields, status: 'done' });

    await assert.rejects(tasks.update(vehicle.id, task.id, { completedAt: null }), ruleBroken(COMPLETED_AT_REQUIRED));
    await assert.rejects(tasks.update(vehicle.id, task.id, { mileageAtCompletion: null }), ruleBroken(MILEAGE_REQUIRED));

    assert.deepStrictEqual(await store.getTask(vehicle.id, task.id), task);
  });

  test('checks the done rule on the saved task, not on the one read before the lock', async () => {
    const old = await tasks.create(vehicle.id, { ...body, ...doneFields });
    const current = await tasks.update(vehicle.id, old.id, { completedAt: null });
    const late = createTaskService({ ...store, getTask: async () => old });

    await assert.rejects(late.update(vehicle.id, old.id, { status: 'done' }), ruleBroken(COMPLETED_AT_REQUIRED));

    assert.deepStrictEqual(await store.getTask(vehicle.id, old.id), current);
  });
});
