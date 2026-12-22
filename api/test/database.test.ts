// What only a real database can get wrong: the other test files check the behaviour itself.
import { test, describe, beforeEach } from 'node:test';
import type { TestContext } from 'node:test';
import assert from 'node:assert';
import { createClient, prisma } from '../db/client.ts';
import { createStore } from '../db/store.ts';
import type { Store } from '../db/store.ts';
import type { Task, Vehicle } from '../types.ts';

const vehicleData: Omit<Vehicle, 'id'> = { type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla', mileage: 100 };
const taskData: Omit<Task, 'id' | 'vehicleId'> = {
  title: 'Change oil',
  category: 'maintenance',
  status: 'planned',
  priority: 'medium',
};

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
