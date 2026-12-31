import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createClient } from '../db/client.ts';
import { createStore } from '../db/store.ts';
import type { Store } from '../db/store.ts';
import { secondTestDatabaseUrl } from './env.ts';
import type { Task, Vehicle } from '../types.ts';

// What the store takes on create: a validated body with its defaults filled in.
type VehicleData = Omit<Vehicle, 'id'>;
type TaskData = Omit<Task, 'id' | 'vehicleId'>;

// Store contract (the store does NOT validate input; routes do that).
// Every method is async: it returns a Promise of the result shown here.
//   ping()                                    -> nothing     (throws if the database can't be reached)
//   replaceAll(vehicles with their tasks)     -> nothing     (deletes everything that was there)
//   createVehicle(data)                       -> vehicle
//   listVehicles()                            -> vehicle[]
//   getVehicle(id)                            -> vehicle | null
//   updateVehicle(id, patch)                  -> vehicle | null
//   correctMileage(id, mileage, check)        -> vehicle | null
//   deleteVehicle(id)                         -> true | false   (cascades to its tasks)
//   createTask(vehicleId, data)               -> task | null    (null if vehicle unknown)
//   listTasks(vehicleId)                      -> task[] | null  (null if vehicle unknown)
//   getTask(vehicleId, taskId)                -> task | null
//   updateTask(vehicleId, taskId, patch)      -> task | null
//   deleteTask(vehicleId, taskId)             -> true | false
// A null value in an update patch removes that field (nothing stores null).
// Invariant: saving a task with status 'done' (createTask / updateTask) raises its vehicle's mileage
// to the task's mileageAtCompletion when that is higher. It never lowers it.

const vehicleData = (overrides: Partial<VehicleData> = {}): VehicleData => ({
  type: 'car',
  name: 'Daily',
  make: 'Toyota',
  model: 'Corolla',
  year: 2015,
  mileage: 120000,
  ...overrides,
});

const taskData = (overrides: Partial<TaskData> = {}): TaskData => ({
  title: 'Change oil',
  category: 'maintenance',
  status: 'planned',
  priority: 'medium',
  ...overrides,
});

let store: Store;
beforeEach(() => {
  store = createStore();
});

describe('vehicles', () => {
  test('createVehicle assigns an id and keeps the given fields', async () => {
    const v = await store.createVehicle(vehicleData());

    assert.strictEqual(typeof v.id, 'string');
    assert.ok(v.id.length > 0);
    assert.deepStrictEqual({ ...v, id: undefined }, { ...vehicleData(), id: undefined });
  });

  test('createVehicle ignores an id in the data and generates its own', async () => {
    // @ts-expect-error the store must ignore an id in the data
    const v = await store.createVehicle(vehicleData({ id: 'my-own-id' }));

    assert.notStrictEqual(v.id, 'my-own-id');
    assert.strictEqual(await store.getVehicle('my-own-id'), null);
    assert.deepStrictEqual(await store.getVehicle(v.id), v);
  });

  test('createVehicle assigns a different id each time', async () => {
    const a = await store.createVehicle(vehicleData());
    const b = await store.createVehicle(vehicleData());

    assert.notStrictEqual(a.id, b.id);
  });

  test('listVehicles returns [] when empty and all vehicles otherwise', async () => {
    assert.deepStrictEqual(await store.listVehicles(), []);

    const a = await store.createVehicle(vehicleData({ name: 'A' }));
    const b = await store.createVehicle(vehicleData({ name: 'B' }));

    assert.deepStrictEqual(await store.listVehicles(), [a, b]);
  });

  test('getVehicle returns the vehicle, or null for an unknown id', async () => {
    const v = await store.createVehicle(vehicleData());

    assert.deepStrictEqual(await store.getVehicle(v.id), v);
    assert.strictEqual(await store.getVehicle('missing'), null);
  });

  test('updateVehicle merges the patch and persists it', async () => {
    const v = await store.createVehicle(vehicleData());

    const updated = (await store.updateVehicle(v.id, { mileage: 125000, name: 'Renamed' }))!;

    assert.strictEqual(updated.mileage, 125000);
    assert.strictEqual(updated.name, 'Renamed');
    assert.strictEqual(updated.make, 'Toyota'); // untouched field kept
    assert.deepStrictEqual(await store.getVehicle(v.id), updated);
  });

  test('updateVehicle returns null for an unknown id', async () => {
    assert.strictEqual(await store.updateVehicle('missing', { name: 'x' }), null);
  });

  test('updateVehicle cannot change id', async () => {
    const v = await store.createVehicle(vehicleData());

    // @ts-expect-error the store must ignore an id in the patch
    const updated = (await store.updateVehicle(v.id, { id: 'hijacked', name: 'Renamed' }))!;

    assert.strictEqual(updated.id, v.id);
    assert.strictEqual(updated.name, 'Renamed');
    assert.deepStrictEqual(await store.getVehicle(v.id), updated);
    assert.strictEqual(await store.getVehicle('hijacked'), null);
  });

  test('updateVehicle with a null value removes that field and keeps the others', async () => {
    const v = await store.createVehicle(vehicleData());

    const updated = (await store.updateVehicle(v.id, { year: null }))!;

    assert.strictEqual('year' in updated, false);
    assert.deepStrictEqual(updated, (({ year, ...rest }) => rest)(v));
    assert.deepStrictEqual(await store.getVehicle(v.id), updated);
  });

  test('updateVehicle with id: null keeps the id', async () => {
    const v = await store.createVehicle(vehicleData());

    // @ts-expect-error the store must keep the id even when the patch nulls it
    const updated = (await store.updateVehicle(v.id, { id: null, name: 'Renamed' }))!;

    assert.strictEqual(updated.id, v.id);
    assert.strictEqual(updated.name, 'Renamed');
    assert.deepStrictEqual(await store.getVehicle(v.id), updated);
  });

  test('deleteVehicle removes it and returns true; false for an unknown id', async () => {
    const v = await store.createVehicle(vehicleData());

    assert.strictEqual(await store.deleteVehicle(v.id), true);
    assert.strictEqual(await store.getVehicle(v.id), null);
    assert.deepStrictEqual(await store.listVehicles(), []);
    assert.strictEqual(await store.deleteVehicle(v.id), false);
  });
});

describe('tasks', () => {
  let vehicle: Vehicle;
  beforeEach(async () => {
    vehicle = await store.createVehicle(vehicleData());
  });

  test('createTask assigns an id, sets vehicleId and keeps the given fields', async () => {
    const t = (await store.createTask(vehicle.id, taskData({ notes: 'synthetic 5W-30' })))!;

    assert.strictEqual(typeof t.id, 'string');
    assert.ok(t.id.length > 0);
    assert.deepStrictEqual(t, {
      ...taskData({ notes: 'synthetic 5W-30' }),
      id: t.id,
      vehicleId: vehicle.id,
    });
  });

  test('createTask ignores an id in the data and generates its own', async () => {
    // @ts-expect-error the store must ignore an id in the data
    const t = (await store.createTask(vehicle.id, taskData({ id: 'my-own-id' })))!;

    assert.notStrictEqual(t.id, 'my-own-id');
    assert.strictEqual(await store.getTask(vehicle.id, 'my-own-id'), null);
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
  });

  test('createTask assigns a different id each time', async () => {
    const a = (await store.createTask(vehicle.id, taskData()))!;
    const b = (await store.createTask(vehicle.id, taskData()))!;

    assert.notStrictEqual(a.id, b.id);
  });

  test('createTask ignores a vehicleId in the data and uses the argument', async () => {
    const other = await store.createVehicle(vehicleData({ name: 'Other' }));

    // @ts-expect-error the store must ignore a vehicleId in the data
    const t = (await store.createTask(vehicle.id, taskData({ vehicleId: other.id })))!;

    assert.strictEqual(t.vehicleId, vehicle.id);
    assert.deepStrictEqual(await store.listTasks(other.id), []);
  });

  test('createTask returns null for an unknown vehicle and stores nothing', async () => {
    assert.strictEqual(await store.createTask('missing', taskData()), null);
    assert.strictEqual(await store.listTasks('missing'), null);
  });

  test('listTasks returns [] when empty and only that vehicle\'s tasks otherwise', async () => {
    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);

    const other = await store.createVehicle(vehicleData({ name: 'Other' }));
    const a = await store.createTask(vehicle.id, taskData({ title: 'A' }));
    const b = await store.createTask(vehicle.id, taskData({ title: 'B' }));
    await store.createTask(other.id, taskData({ title: 'C' }));

    assert.deepStrictEqual(await store.listTasks(vehicle.id), [a, b]);
  });

  test('listTasks returns null for an unknown vehicle', async () => {
    assert.strictEqual(await store.listTasks('missing'), null);
  });

  test('getTask returns the task, or null for an unknown task id', async () => {
    const t = (await store.createTask(vehicle.id, taskData()))!;

    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
    assert.strictEqual(await store.getTask(vehicle.id, 'missing'), null);
  });

  test('updateTask merges the patch and persists it', async () => {
    const t = (await store.createTask(vehicle.id, taskData()))!;

    const updated = (await store.updateTask(vehicle.id, t.id, {
      status: 'done',
      actualCost: 55,
      completedAt: '2026-12-01T10:00:00.000Z',
      mileageAtCompletion: 121000,
    }))!;

    assert.strictEqual(updated.status, 'done');
    assert.strictEqual(updated.actualCost, 55);
    assert.strictEqual(updated.title, 'Change oil'); // untouched field kept
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), updated);
  });

  test('updateTask with null values removes those fields and keeps the others', async () => {
    const t = (await store.createTask(vehicle.id, taskData({ notes: 'old', actualCost: 55 })))!;

    const updated = (await store.updateTask(vehicle.id, t.id, { notes: null, actualCost: null, title: 'Renamed' }))!;

    assert.strictEqual('notes' in updated, false);
    assert.strictEqual('actualCost' in updated, false);
    assert.strictEqual(updated.title, 'Renamed');
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), updated);
  });

  test('updateTask with null for a field that is not set changes nothing and stores no null', async () => {
    const t = (await store.createTask(vehicle.id, taskData()))!;

    const updated = await store.updateTask(vehicle.id, t.id, { notes: null });

    assert.deepStrictEqual(updated, t);
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), t);
  });

  test('updateTask with id: null or vehicleId: null keeps both', async () => {
    const t = (await store.createTask(vehicle.id, taskData()))!;

    // @ts-expect-error the store must keep id and vehicleId even when the patch nulls them
    const updated = (await store.updateTask(vehicle.id, t.id, { id: null, vehicleId: null, title: 'Renamed' }))!;

    assert.strictEqual(updated.id, t.id);
    assert.strictEqual(updated.vehicleId, vehicle.id);
    assert.strictEqual(updated.title, 'Renamed');
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), updated);
  });

  test('updateTask returns null for an unknown task id', async () => {
    assert.strictEqual(await store.updateTask(vehicle.id, 'missing', { title: 'x' }), null);
  });

  test('updateTask cannot change id or vehicleId', async () => {
    const other = await store.createVehicle(vehicleData({ name: 'Other' }));
    const t = (await store.createTask(vehicle.id, taskData()))!;

    const updated = (await store.updateTask(vehicle.id, t.id, {
      // @ts-expect-error the store must ignore id and vehicleId in the patch
      id: 'hijacked',
      vehicleId: other.id,
      title: 'Renamed',
    }))!;

    assert.strictEqual(updated.id, t.id);
    assert.strictEqual(updated.vehicleId, vehicle.id);
    assert.strictEqual(updated.title, 'Renamed');
    assert.deepStrictEqual(await store.getTask(vehicle.id, t.id), updated);
    assert.deepStrictEqual(await store.listTasks(other.id), []);
  });

  test('deleteTask removes it and returns true; false for an unknown task id', async () => {
    const t = (await store.createTask(vehicle.id, taskData()))!;

    assert.strictEqual(await store.deleteTask(vehicle.id, t.id), true);
    assert.strictEqual(await store.getTask(vehicle.id, t.id), null);
    assert.deepStrictEqual(await store.listTasks(vehicle.id), []);
    assert.strictEqual(await store.deleteTask(vehicle.id, t.id), false);
  });
});

describe('tasks are scoped to their own vehicle', () => {
  let a: Vehicle, b: Vehicle, taskOfA: Task;
  beforeEach(async () => {
    a = await store.createVehicle(vehicleData({ name: 'A' }));
    b = await store.createVehicle(vehicleData({ name: 'B' }));
    taskOfA = (await store.createTask(a.id, taskData({ title: 'Task of A' })))!;
  });

  test('getTask through another vehicle\'s id returns null', async () => {
    assert.strictEqual(await store.getTask(b.id, taskOfA.id), null);
  });

  test('updateTask through another vehicle\'s id returns null and changes nothing', async () => {
    assert.strictEqual(await store.updateTask(b.id, taskOfA.id, { title: 'Changed' }), null);
    assert.strictEqual((await store.getTask(a.id, taskOfA.id))!.title, 'Task of A');
  });

  test('deleteTask through another vehicle\'s id returns false and deletes nothing', async () => {
    assert.strictEqual(await store.deleteTask(b.id, taskOfA.id), false);
    assert.deepStrictEqual(await store.getTask(a.id, taskOfA.id), taskOfA);
  });
});

describe('deleting a vehicle', () => {
  test('deletes its tasks but not other vehicles\' tasks', async () => {
    const a = await store.createVehicle(vehicleData({ name: 'A' }));
    const b = await store.createVehicle(vehicleData({ name: 'B' }));
    const taskOfA = (await store.createTask(a.id, taskData({ title: 'Task of A' })))!;
    const taskOfB = await store.createTask(b.id, taskData({ title: 'Task of B' }));

    assert.strictEqual(await store.deleteVehicle(a.id), true);

    assert.strictEqual(await store.listTasks(a.id), null);
    assert.strictEqual(await store.getTask(a.id, taskOfA.id), null);
    assert.deepStrictEqual(await store.getVehicle(b.id), b);
    assert.deepStrictEqual(await store.listTasks(b.id), [taskOfB]);
  });
});

describe('saving a done task raises the vehicle mileage', () => {
  let vehicle: Vehicle;
  beforeEach(async () => {
    vehicle = await store.createVehicle(vehicleData({ mileage: 120000 }));
  });
  const mileageOf = async (v = vehicle) => (await store.getVehicle(v.id))!.mileage;
  const done = (mileageAtCompletion: number, extra: Partial<TaskData> = {}) =>
    taskData({ status: 'done', completedAt: '2026-12-01', mileageAtCompletion, ...extra });

  test('createTask raises it when the task mileage is higher', async () => {
    await store.createTask(vehicle.id, done(125000));
    assert.strictEqual(await mileageOf(), 125000);
  });

  test('createTask leaves it alone when the task mileage is equal or lower', async () => {
    await store.createTask(vehicle.id, done(120000));
    await store.createTask(vehicle.id, done(90000));
    assert.strictEqual(await mileageOf(), 120000);
  });

  test('createTask with planned or in_progress status never changes it', async () => {
    await store.createTask(vehicle.id, taskData({ status: 'planned', mileageAtCompletion: 999999 }));
    await store.createTask(vehicle.id, taskData({ status: 'in_progress', mileageAtCompletion: 999999 }));
    assert.strictEqual(await mileageOf(), 120000);
  });

  test('updateTask raises it when a task becomes done', async () => {
    const t = (await store.createTask(vehicle.id, taskData({ mileageAtCompletion: 130000, completedAt: '2026-12-01' })))!;
    assert.strictEqual(await mileageOf(), 120000);

    await store.updateTask(vehicle.id, t.id, { status: 'done' });

    assert.strictEqual(await mileageOf(), 130000);
  });

  test('updateTask raises it when a done task gets a higher mileageAtCompletion', async () => {
    const t = (await store.createTask(vehicle.id, done(125000)))!;

    await store.updateTask(vehicle.id, t.id, { mileageAtCompletion: 140000 });

    assert.strictEqual(await mileageOf(), 140000);
  });

  test('updateTask does not lower it when a done task gets a lower mileageAtCompletion', async () => {
    const t = (await store.createTask(vehicle.id, done(125000)))!;

    await store.updateTask(vehicle.id, t.id, { mileageAtCompletion: 100 });

    assert.strictEqual(await mileageOf(), 125000);
  });

  test('updateTask on a task that is not done never changes it', async () => {
    const t = (await store.createTask(vehicle.id, taskData({ status: 'in_progress' })))!;

    await store.updateTask(vehicle.id, t.id, { mileageAtCompletion: 999999 });

    assert.strictEqual(await mileageOf(), 120000);
  });

  test('moving a task away from done, or deleting it, does not lower it', async () => {
    const t = (await store.createTask(vehicle.id, done(125000)))!;

    await store.updateTask(vehicle.id, t.id, { status: 'planned' });
    assert.strictEqual(await mileageOf(), 125000);

    await store.deleteTask(vehicle.id, t.id);
    assert.strictEqual(await mileageOf(), 125000);
  });

  test('with several done tasks the highest wins', async () => {
    await store.createTask(vehicle.id, done(130000));
    await store.createTask(vehicle.id, done(125000));
    await store.createTask(vehicle.id, done(150000));
    assert.strictEqual(await mileageOf(), 150000);
  });

  test('other vehicles are untouched', async () => {
    const other = await store.createVehicle(vehicleData({ name: 'Other', mileage: 5 }));

    await store.createTask(vehicle.id, done(125000));

    assert.strictEqual(await mileageOf(other), 5);
  });

  test('a done task without a numeric mileageAtCompletion never writes NaN or undefined', async () => {
    await store.createTask(vehicle.id, taskData({ status: 'done' }));
    // @ts-expect-error a non-number mileageAtCompletion, on purpose
    await store.createTask(vehicle.id, taskData({ status: 'done', mileageAtCompletion: 'lots' }));
    await store.createTask(vehicle.id, taskData({ status: 'done', mileageAtCompletion: NaN }));
    assert.strictEqual(await mileageOf(), 120000);
  });

  test('a vehicle without a mileage gets the task mileage', async () => {
    const v = await store.createVehicle(vehicleData({ mileage: undefined }));
    await store.createTask(v.id, done(500));
    assert.strictEqual(await mileageOf(v), 500);
  });

  test('updateTask through the wrong vehicle returns null and raises nothing', async () => {
    const other = await store.createVehicle(vehicleData({ name: 'Other', mileage: 5 }));
    const t = (await store.createTask(vehicle.id, taskData({ mileageAtCompletion: 130000, completedAt: '2026-12-01' })))!;

    assert.strictEqual(await store.updateTask(other.id, t.id, { status: 'done' }), null);

    assert.strictEqual(await mileageOf(), 120000);
    assert.strictEqual(await mileageOf(other), 5);
  });

  test('createTask for an unknown vehicle returns null and raises nothing', async () => {
    assert.strictEqual(await store.createTask('missing', done(999999)), null);
    assert.strictEqual(await mileageOf(), 120000);
  });
});

describe('correctMileage', () => {
  const done = (mileageAtCompletion: number) =>
    taskData({ status: 'done', completedAt: '2026-12-01', mileageAtCompletion });
  const allow = () => {};

  test('lowers the mileage, keeps the other fields and persists it', async () => {
    const v = await store.createVehicle(vehicleData({ mileage: 120000 }));

    const corrected = await store.correctMileage(v.id, 5000, allow);

    assert.deepStrictEqual(corrected, { ...v, mileage: 5000 });
    assert.deepStrictEqual(await store.getVehicle(v.id), corrected);
  });

  test('check gets the highest mileage of the done tasks of this vehicle only', async () => {
    const v = await store.createVehicle(vehicleData({ mileage: 0 }));
    const other = await store.createVehicle(vehicleData({ mileage: 0 }));
    await store.createTask(v.id, done(100));
    await store.createTask(v.id, done(300));
    await store.createTask(v.id, done(200));
    await store.createTask(v.id, taskData({ mileageAtCompletion: 800 }));
    await store.createTask(v.id, taskData({ status: 'in_progress', mileageAtCompletion: 900 }));
    await store.createTask(other.id, done(1000));
    const seen: unknown[] = [];

    await store.correctMileage(v.id, 300, (current) => seen.push(current));

    assert.deepStrictEqual(seen, [{ highestDoneMileage: 300 }]);
  });

  test('check gets null when there are no done tasks', async () => {
    const v = await store.createVehicle(vehicleData());
    await store.createTask(v.id, taskData({ mileageAtCompletion: 800 }));
    const seen: unknown[] = [];

    await store.correctMileage(v.id, 1, (current) => seen.push(current));

    assert.deepStrictEqual(seen, [{ highestDoneMileage: null }]);
  });

  test('saves nothing when check throws, and the caller gets that error', async () => {
    const v = await store.createVehicle(vehicleData());
    const refused = new Error('refused');

    await assert.rejects(
      store.correctMileage(v.id, 1, () => {
        throw refused;
      }),
      refused,
    );

    assert.deepStrictEqual(await store.getVehicle(v.id), v);
  });

  test('returns null for an unknown id', async () => {
    assert.strictEqual(await store.correctMileage('missing', 1, allow), null);
  });
});

describe('isolation', () => {
  test('two stores created with createStore() do not share data', async (t) => {
    const s1 = createStore();
    // Two stores are separate when their databases are: the second one gets the second test database.
    const db = createClient(secondTestDatabaseUrl);
    t.after(() => db.$disconnect());
    const s2 = createStore(db);

    const v = await s1.createVehicle(vehicleData());
    await s1.createTask(v.id, taskData());

    assert.deepStrictEqual(await s2.listVehicles(), []);
    assert.strictEqual(await s2.getVehicle(v.id), null);
    assert.strictEqual(await s2.listTasks(v.id), null);
    assert.strictEqual((await s1.listVehicles()).length, 1);
  });

  test('mutating a vehicle returned by createVehicle does not change the store', async () => {
    const v = await store.createVehicle(vehicleData());

    v.name = 'Mutated';
    v.mileage = 1;

    const stored = (await store.getVehicle(v.id))!;
    assert.strictEqual(stored.name, 'Daily');
    assert.strictEqual(stored.mileage, 120000);
  });

  test('mutating a vehicle returned by getVehicle/listVehicles/updateVehicle does not change the store', async () => {
    const v = await store.createVehicle(vehicleData());

    (await store.getVehicle(v.id))!.name = 'Mutated via get';
    (await store.listVehicles())[0].name = 'Mutated via list';
    (await store.updateVehicle(v.id, { year: 2016 }))!.name = 'Mutated via update';
    // @ts-expect-error pushing junk into a returned array, on purpose
    (await store.listVehicles()).push({ id: 'fake' });

    assert.strictEqual((await store.getVehicle(v.id))!.name, 'Daily');
    assert.strictEqual((await store.listVehicles()).length, 1);
  });

  test('mutating a task returned by createTask/getTask/listTasks/updateTask does not change the store', async () => {
    const v = await store.createVehicle(vehicleData());
    const t = (await store.createTask(v.id, taskData()))!;

    t.title = 'Mutated via create';
    (await store.getTask(v.id, t.id))!.title = 'Mutated via get';
    (await store.listTasks(v.id))![0].title = 'Mutated via list';
    (await store.updateTask(v.id, t.id, { priority: 'high' }))!.title = 'Mutated via update';
    // @ts-expect-error pushing junk into a returned array, on purpose
    (await store.listTasks(v.id))!.push({ id: 'fake' });

    assert.strictEqual((await store.getTask(v.id, t.id))!.title, 'Change oil');
    assert.strictEqual((await store.listTasks(v.id))!.length, 1);
  });

  test('mutating the input object after create does not change the store', async () => {
    const input = vehicleData();
    const v = await store.createVehicle(input);

    input.name = 'Mutated input';

    assert.strictEqual((await store.getVehicle(v.id))!.name, 'Daily');
  });
});

describe('replaceAll', () => {
  const garage = [
    {
      ...vehicleData({ name: 'First' }),
      id: 'v1',
      tasks: [
        { ...taskData({ title: 'A' }), id: 't1' },
        { ...taskData({ title: 'B' }), id: 't2' },
      ],
    },
    { ...vehicleData({ name: 'Second' }), id: 'v2', tasks: [] },
  ];
  const everything = async () => {
    const vehicles = await store.listVehicles();
    return Promise.all(vehicles.map(async (v) => ({ ...v, tasks: await store.listTasks(v.id) })));
  };
  const saved = garage.map((v) => ({ ...v, tasks: v.tasks.map((t) => ({ ...t, vehicleId: v.id })) }));

  test('deletes what was there and saves the given vehicles and tasks, with their ids and order', async () => {
    const old = await store.createVehicle(vehicleData());
    await store.createTask(old.id, taskData());

    await store.replaceAll(garage);

    assert.deepStrictEqual(await everything(), saved);
  });

  test('gives the same result the second time, also after changes', async () => {
    await store.replaceAll(garage);
    await store.updateVehicle('v1', { name: 'Changed' });
    await store.deleteTask('v1', 't1');

    await store.replaceAll(garage);

    assert.deepStrictEqual(await everything(), saved);
  });

  test('keeps the old data when something fails', async () => {
    const old = await store.createVehicle(vehicleData());

    await assert.rejects(store.replaceAll([garage[1], garage[1]])); // the same id twice

    assert.deepStrictEqual(await store.listVehicles(), [old]);
  });
});
