// What only a real database can get wrong: the other test files check the behaviour itself.
import { test, describe, beforeEach } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert';
import type { Response } from 'supertest';
import { createApp } from '../app.ts';
import { createClient, prisma } from '../db/client.ts';
import { createStore } from '../db/store.ts';
import type { Store } from '../db/store.ts';
import type { Task, Vehicle } from '../types.ts';
import request from './request.ts';

const vehicleData: Omit<Vehicle, 'id'> = { type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla', mileage: 100 };
const taskData: Omit<Task, 'id' | 'vehicleId'> = {
  title: 'Change oil',
  category: 'maintenance',
  status: 'planned',
  priority: 'medium',
};

// Not done yet, but has what a done task needs.
const planned = { ...taskData, completedAt: '2026-12-01', mileageAtCompletion: 50 };

let store: Store;
beforeEach(() => {
  store = createStore();
});

test('a second connection to the same database sees the saved data', async (t) => {
  const vehicle = await store.createVehicle(vehicleData);
  const db = createClient();
  t.after(() => db.$disconnect());

  assert.deepStrictEqual(await createStore(db).listVehicles(), [vehicle]);
});

describe('numbers come back as they were saved', () => {
  test('a fractional and a very large mileage', async () => {
    for (const mileage of [100.5, 0.1 + 0.2, 3_000_000_000]) {
      const { id } = await store.createVehicle({ ...vehicleData, mileage });

      assert.strictEqual((await store.getVehicle(id))!.mileage, mileage);
    }
  });

  test('costs with many decimals or many digits', async () => {
    const { id } = await store.createVehicle(vehicleData);
    const costs = { estimatedCost: 0.004, actualCost: 123456789012.34 };

    const task = (await store.createTask(id, { ...taskData, ...costs }))!;

    const saved = (await store.getTask(id, task.id))!;
    assert.strictEqual(saved.estimatedCost, costs.estimatedCost);
    assert.strictEqual(saved.actualCost, costs.actualCost);
  });
});

describe('lists stay in the order of creation after an update', () => {
  test('vehicles', async () => {
    const first = await store.createVehicle({ ...vehicleData, name: 'A' });
    await store.createVehicle({ ...vehicleData, name: 'B' });

    await store.updateVehicle(first.id, { name: 'A2' });

    assert.deepStrictEqual((await store.listVehicles()).map((v) => v.name), ['A2', 'B']);
  });

  test('tasks', async () => {
    const { id } = await store.createVehicle(vehicleData);
    const first = (await store.createTask(id, { ...taskData, title: 'A' }))!;
    await store.createTask(id, { ...taskData, title: 'B' });

    await store.updateTask(id, first.id, { title: 'A2' });

    assert.deepStrictEqual((await store.listTasks(id))!.map((t) => t.title), ['A2', 'B']);
  });
});

describe('a done task and the vehicle mileage are saved together or not at all', () => {
  const done = { ...taskData, status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 500 } as const;

  // Makes the database refuse every change to a vehicle, until the test ends.
  async function refuseVehicleUpdates(t: TestContext) {
    await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION refuse_update() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'vehicle update refused'; END $$`);
    await prisma.$executeRawUnsafe(`CREATE OR REPLACE TRIGGER refuse_update BEFORE UPDATE ON "Vehicle"
      FOR EACH ROW EXECUTE FUNCTION refuse_update()`);
    t.after(async () => {
      await prisma.$executeRawUnsafe('DROP TRIGGER IF EXISTS refuse_update ON "Vehicle"');
      await prisma.$executeRawUnsafe('DROP FUNCTION IF EXISTS refuse_update');
    });
  }

  test('createTask', async (t) => {
    const { id } = await store.createVehicle(vehicleData);
    await refuseVehicleUpdates(t);

    await assert.rejects(store.createTask(id, done), /vehicle update refused/);

    assert.deepStrictEqual(await store.listTasks(id), []);
  });

  test('updateTask', async (t) => {
    const { id } = await store.createVehicle(vehicleData);
    const task = (await store.createTask(id, taskData))!;
    await refuseVehicleUpdates(t);

    await assert.rejects(store.updateTask(id, task.id, done), /vehicle update refused/);

    assert.deepStrictEqual(await store.getTask(id, task.id), task);
  });
});

// The routes check the rules before the store saves. Another request can save in between, so the
// store checks again while it holds the lock.
describe('a request that checked old data', () => {
  // getVehicle and getTask of this app still answer with what was there before the change, which is
  // what a request sees when another one saves right after its check.
  const appThatSaw = (old: Partial<Store>) => createApp({ ...store, ...old });

  test('can not lower the mileage, and saves nothing', async () => {
    const old = await store.createVehicle(vehicleData);
    const current = await store.updateVehicle(old.id, { mileage: 300 });

    const res = await request(appThatSaw({ getVehicle: async () => old }))
      .patch(`/vehicles/${old.id}`)
      .send({ name: 'Renamed', mileage: 200 });

    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual(res.body, { error: 'mileage can not decrease (current: 300)' });
    assert.deepStrictEqual(await store.getVehicle(old.id), current);
  });

  test('can not leave a done task without completedAt', async () => {
    const { id } = await store.createVehicle(vehicleData);
    const old = (await store.createTask(id, planned))!;
    const current = await store.updateTask(id, old.id, { completedAt: null });

    const res = await request(appThatSaw({ getTask: async () => old }))
      .patch(`/vehicles/${id}/tasks/${old.id}`)
      .send({ status: 'done' });

    assert.strictEqual(res.status, 400);
    assert.deepStrictEqual(res.body, { error: 'completedAt is required when status is done' });
    assert.deepStrictEqual(await store.getTask(id, old.id), current);
  });

  test('gets 404, not null, when the vehicle was deleted', async () => {
    const old = await store.createVehicle(vehicleData);
    await store.deleteVehicle(old.id);
    const app = appThatSaw({ getVehicle: async () => old });
    const tasks = `/vehicles/${old.id}/tasks`;

    for (const res of [
      await request(app).patch(`/vehicles/${old.id}`).send({ name: 'x' }),
      await request(app).post(tasks).send(taskData),
      await request(app).get(tasks),
    ]) {
      assert.strictEqual(res.status, 404);
      assert.deepStrictEqual(res.body, { error: 'Vehicle not found' });
    }
  });

  test('gets 404, not null, when the task was deleted', async () => {
    const { id } = await store.createVehicle(vehicleData);
    const old = (await store.createTask(id, taskData))!;
    await store.deleteTask(id, old.id);

    const res = await request(appThatSaw({ getTask: async () => old }))
      .patch(`/vehicles/${id}/tasks/${old.id}`)
      .send({ title: 'x' });

    assert.strictEqual(res.status, 404);
    assert.deepStrictEqual(res.body, { error: 'Task not found' });
  });
});

// The highest mileage of the done tasks must be read after the vehicle is locked, not before.
test('a mileage correction waits for a done task that is being saved, and sees it', async () => {
  const { id } = await store.createVehicle(vehicleData);
  let correction: Promise<Response> | undefined;

  // Does by hand what createTask does, and stays open until the correction is waiting for the lock.
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Vehicle" WHERE "id" = ${id} FOR UPDATE`;
    await tx.task.create({
      data: { ...planned, status: 'done', mileageAtCompletion: 500, id: 'done-task', vehicleId: id },
    });
    await tx.vehicle.update({ where: { id }, data: { mileage: 500 } });

    // supertest sends the request only when then() is called.
    correction = request(createApp(store))
      .post(`/vehicles/${id}/mileage-correction`)
      .send({ mileage: 200 })
      .then((res) => res);
    await waitForBlockedQuery();
  });

  const res = (await correction)!;
  assert.strictEqual(res.status, 400);
  assert.deepStrictEqual(res.body, {
    error: 'mileage can not be lower than 500, the highest mileage of a done task',
  });
  assert.strictEqual((await store.getVehicle(id))!.mileage, 500);
});

// Resolves when some query in this database waits for a lock. Fails after 3 seconds.
async function waitForBlockedQuery() {
  const end = Date.now() + 3000;
  while (Date.now() < end) {
    const [{ waiting }] = await prisma.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('No query is waiting for a lock');
}

describe('many requests at the same time', () => {
  test('a mileage correction never leaves the mileage below a done task', async () => {
    const app = createApp(store);
    for (let round = 0; round < 5; round++) {
      const { id } = await store.createVehicle({ ...vehicleData, mileage: 1000 });
      const done = { ...planned, status: 'done' };

      const responses = await Promise.all(
        Array.from({ length: 10 }, (_, i) => [
          request(app).post(`/vehicles/${id}/tasks`).send({ ...done, mileageAtCompletion: 100 + i }),
          request(app).post(`/vehicles/${id}/mileage-correction`).send({ mileage: 100 + i }),
        ]).flat(),
      );

      for (const res of responses) assert.ok([200, 201, 400].includes(res.status), `status ${res.status}`);
      const highest = Math.max(...(await store.listTasks(id))!.map((t) => t.mileageAtCompletion!));
      assert.strictEqual(highest, 109);
      assert.ok((await store.getVehicle(id))!.mileage >= highest);
    }
  });

  test('never lower the mileage', async () => {
    const app = createApp(store);
    const { id } = await store.createVehicle(vehicleData);
    // Highest first: without the second check, a later and lower one overwrites it.
    const mileages = Array.from({ length: 20 }, (_, i) => 120 - i);

    const responses = await Promise.all(
      mileages.map((mileage) => request(app).patch(`/vehicles/${id}`).send({ mileage })),
    );

    for (const res of responses) assert.ok([200, 400].includes(res.status), `status ${res.status}`);
    assert.strictEqual((await store.getVehicle(id))!.mileage, 120);
  });

  test('never leave a done task without completedAt', async () => {
    const app = createApp(store);
    const { id } = await store.createVehicle(vehicleData);

    for (let i = 0; i < 10; i++) {
      const task = (await store.createTask(id, planned))!;
      const url = `/vehicles/${id}/tasks/${task.id}`;

      const responses = await Promise.all([
        request(app).patch(url).send({ status: 'done' }),
        request(app).patch(url).send({ completedAt: null }),
      ]);

      // Whichever is saved first, the other one would break the rule.
      assert.deepStrictEqual(responses.map((r) => r.status).sort(), [200, 400]);
      const saved = (await store.getTask(id, task.id))!;
      assert.ok(saved.status !== 'done' || saved.completedAt !== undefined);
    }
  });
});
