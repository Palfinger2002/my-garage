import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert';
import { createStore } from '../db/store.ts';
import type { Store } from '../db/store.ts';
import type { Task, Vehicle } from '../types.ts';

// What the store takes on create: a validated body with its defaults filled in.
type VehicleData = Omit<Vehicle, 'id'>;
type TaskData = Omit<Task, 'id' | 'vehicleId'>;

// Store contract (the store does NOT validate input; routes do that):
//   createVehicle(data)                       -> vehicle
//   listVehicles()                            -> vehicle[]
//   getVehicle(id)                            -> vehicle | null
//   updateVehicle(id, patch)                  -> vehicle | null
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
  test('createVehicle assigns an id and keeps the given fields', () => {
    const v = store.createVehicle(vehicleData());

    assert.strictEqual(typeof v.id, 'string');
    assert.ok(v.id.length > 0);
    assert.deepStrictEqual({ ...v, id: undefined }, { ...vehicleData(), id: undefined });
  });

  test('createVehicle ignores an id in the data and generates its own', () => {
    // @ts-expect-error the store must ignore an id in the data
    const v = store.createVehicle(vehicleData({ id: 'my-own-id' }));

    assert.notStrictEqual(v.id, 'my-own-id');
    assert.strictEqual(store.getVehicle('my-own-id'), null);
    assert.deepStrictEqual(store.getVehicle(v.id), v);
  });

  test('createVehicle assigns a different id each time', () => {
    const a = store.createVehicle(vehicleData());
    const b = store.createVehicle(vehicleData());

    assert.notStrictEqual(a.id, b.id);
  });

  test('listVehicles returns [] when empty and all vehicles otherwise', () => {
    assert.deepStrictEqual(store.listVehicles(), []);

    const a = store.createVehicle(vehicleData({ name: 'A' }));
    const b = store.createVehicle(vehicleData({ name: 'B' }));

    assert.deepStrictEqual(store.listVehicles(), [a, b]);
  });

  test('getVehicle returns the vehicle, or null for an unknown id', () => {
    const v = store.createVehicle(vehicleData());

    assert.deepStrictEqual(store.getVehicle(v.id), v);
    assert.strictEqual(store.getVehicle('missing'), null);
  });

  test('updateVehicle merges the patch and persists it', () => {
    const v = store.createVehicle(vehicleData());

    const updated = store.updateVehicle(v.id, { mileage: 125000, name: 'Renamed' })!;

    assert.strictEqual(updated.mileage, 125000);
    assert.strictEqual(updated.name, 'Renamed');
    assert.strictEqual(updated.make, 'Toyota'); // untouched field kept
    assert.deepStrictEqual(store.getVehicle(v.id), updated);
  });

  test('updateVehicle returns null for an unknown id', () => {
    assert.strictEqual(store.updateVehicle('missing', { name: 'x' }), null);
  });

  test('updateVehicle cannot change id', () => {
    const v = store.createVehicle(vehicleData());

    // @ts-expect-error the store must ignore an id in the patch
    const updated = store.updateVehicle(v.id, { id: 'hijacked', name: 'Renamed' })!;

    assert.strictEqual(updated.id, v.id);
    assert.strictEqual(updated.name, 'Renamed');
    assert.deepStrictEqual(store.getVehicle(v.id), updated);
    assert.strictEqual(store.getVehicle('hijacked'), null);
  });

  test('updateVehicle with a null value removes that field and keeps the others', () => {
    const v = store.createVehicle(vehicleData());

    const updated = store.updateVehicle(v.id, { year: null })!;

    assert.strictEqual('year' in updated, false);
    assert.deepStrictEqual(updated, (({ year, ...rest }) => rest)(v));
    assert.deepStrictEqual(store.getVehicle(v.id), updated);
  });

  test('updateVehicle with id: null keeps the id', () => {
    const v = store.createVehicle(vehicleData());

    // @ts-expect-error the store must keep the id even when the patch nulls it
    const updated = store.updateVehicle(v.id, { id: null, name: 'Renamed' })!;

    assert.strictEqual(updated.id, v.id);
    assert.strictEqual(updated.name, 'Renamed');
    assert.deepStrictEqual(store.getVehicle(v.id), updated);
  });

  test('deleteVehicle removes it and returns true; false for an unknown id', () => {
    const v = store.createVehicle(vehicleData());

    assert.strictEqual(store.deleteVehicle(v.id), true);
    assert.strictEqual(store.getVehicle(v.id), null);
    assert.deepStrictEqual(store.listVehicles(), []);
    assert.strictEqual(store.deleteVehicle(v.id), false);
  });
});

describe('tasks', () => {
  let vehicle: Vehicle;
  beforeEach(() => {
    vehicle = store.createVehicle(vehicleData());
  });

  test('createTask assigns an id, sets vehicleId and keeps the given fields', () => {
    const t = store.createTask(vehicle.id, taskData({ notes: 'synthetic 5W-30' }))!;

    assert.strictEqual(typeof t.id, 'string');
    assert.ok(t.id.length > 0);
    assert.deepStrictEqual(t, {
      ...taskData({ notes: 'synthetic 5W-30' }),
      id: t.id,
      vehicleId: vehicle.id,
    });
  });

  test('createTask ignores an id in the data and generates its own', () => {
    // @ts-expect-error the store must ignore an id in the data
    const t = store.createTask(vehicle.id, taskData({ id: 'my-own-id' }))!;

    assert.notStrictEqual(t.id, 'my-own-id');
    assert.strictEqual(store.getTask(vehicle.id, 'my-own-id'), null);
    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), t);
  });

  test('createTask assigns a different id each time', () => {
    const a = store.createTask(vehicle.id, taskData())!;
    const b = store.createTask(vehicle.id, taskData())!;

    assert.notStrictEqual(a.id, b.id);
  });

  test('createTask ignores a vehicleId in the data and uses the argument', () => {
    const other = store.createVehicle(vehicleData({ name: 'Other' }));

    // @ts-expect-error the store must ignore a vehicleId in the data
    const t = store.createTask(vehicle.id, taskData({ vehicleId: other.id }))!;

    assert.strictEqual(t.vehicleId, vehicle.id);
    assert.deepStrictEqual(store.listTasks(other.id), []);
  });

  test('createTask returns null for an unknown vehicle and stores nothing', () => {
    assert.strictEqual(store.createTask('missing', taskData()), null);
    assert.strictEqual(store.listTasks('missing'), null);
  });

  test('listTasks returns [] when empty and only that vehicle\'s tasks otherwise', () => {
    assert.deepStrictEqual(store.listTasks(vehicle.id), []);

    const other = store.createVehicle(vehicleData({ name: 'Other' }));
    const a = store.createTask(vehicle.id, taskData({ title: 'A' }));
    const b = store.createTask(vehicle.id, taskData({ title: 'B' }));
    store.createTask(other.id, taskData({ title: 'C' }));

    assert.deepStrictEqual(store.listTasks(vehicle.id), [a, b]);
  });

  test('listTasks returns null for an unknown vehicle', () => {
    assert.strictEqual(store.listTasks('missing'), null);
  });

  test('getTask returns the task, or null for an unknown task id', () => {
    const t = store.createTask(vehicle.id, taskData())!;

    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), t);
    assert.strictEqual(store.getTask(vehicle.id, 'missing'), null);
  });

  test('updateTask merges the patch and persists it', () => {
    const t = store.createTask(vehicle.id, taskData())!;

    const updated = store.updateTask(vehicle.id, t.id, {
      status: 'done',
      actualCost: 55,
      completedAt: '2026-12-01T10:00:00.000Z',
      mileageAtCompletion: 121000,
    })!;

    assert.strictEqual(updated.status, 'done');
    assert.strictEqual(updated.actualCost, 55);
    assert.strictEqual(updated.title, 'Change oil'); // untouched field kept
    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), updated);
  });

  test('updateTask with null values removes those fields and keeps the others', () => {
    const t = store.createTask(vehicle.id, taskData({ notes: 'old', actualCost: 55 }))!;

    const updated = store.updateTask(vehicle.id, t.id, { notes: null, actualCost: null, title: 'Renamed' })!;

    assert.strictEqual('notes' in updated, false);
    assert.strictEqual('actualCost' in updated, false);
    assert.strictEqual(updated.title, 'Renamed');
    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), updated);
  });

  test('updateTask with null for a field that is not set changes nothing and stores no null', () => {
    const t = store.createTask(vehicle.id, taskData())!;

    const updated = store.updateTask(vehicle.id, t.id, { notes: null });

    assert.deepStrictEqual(updated, t);
    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), t);
  });

  test('updateTask with id: null or vehicleId: null keeps both', () => {
    const t = store.createTask(vehicle.id, taskData())!;

    // @ts-expect-error the store must keep id and vehicleId even when the patch nulls them
    const updated = store.updateTask(vehicle.id, t.id, { id: null, vehicleId: null, title: 'Renamed' })!;

    assert.strictEqual(updated.id, t.id);
    assert.strictEqual(updated.vehicleId, vehicle.id);
    assert.strictEqual(updated.title, 'Renamed');
    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), updated);
  });

  test('updateTask returns null for an unknown task id', () => {
    assert.strictEqual(store.updateTask(vehicle.id, 'missing', { title: 'x' }), null);
  });

  test('updateTask cannot change id or vehicleId', () => {
    const other = store.createVehicle(vehicleData({ name: 'Other' }));
    const t = store.createTask(vehicle.id, taskData())!;

    const updated = store.updateTask(vehicle.id, t.id, {
      // @ts-expect-error the store must ignore id and vehicleId in the patch
      id: 'hijacked',
      vehicleId: other.id,
      title: 'Renamed',
    })!;

    assert.strictEqual(updated.id, t.id);
    assert.strictEqual(updated.vehicleId, vehicle.id);
    assert.strictEqual(updated.title, 'Renamed');
    assert.deepStrictEqual(store.getTask(vehicle.id, t.id), updated);
    assert.deepStrictEqual(store.listTasks(other.id), []);
  });

  test('deleteTask removes it and returns true; false for an unknown task id', () => {
    const t = store.createTask(vehicle.id, taskData())!;

    assert.strictEqual(store.deleteTask(vehicle.id, t.id), true);
    assert.strictEqual(store.getTask(vehicle.id, t.id), null);
    assert.deepStrictEqual(store.listTasks(vehicle.id), []);
    assert.strictEqual(store.deleteTask(vehicle.id, t.id), false);
  });
});

describe('tasks are scoped to their own vehicle', () => {
  let a: Vehicle, b: Vehicle, taskOfA: Task;
  beforeEach(() => {
    a = store.createVehicle(vehicleData({ name: 'A' }));
    b = store.createVehicle(vehicleData({ name: 'B' }));
    taskOfA = store.createTask(a.id, taskData({ title: 'Task of A' }))!;
  });

  test('getTask through another vehicle\'s id returns null', () => {
    assert.strictEqual(store.getTask(b.id, taskOfA.id), null);
  });

  test('updateTask through another vehicle\'s id returns null and changes nothing', () => {
    assert.strictEqual(store.updateTask(b.id, taskOfA.id, { title: 'Changed' }), null);
    assert.strictEqual(store.getTask(a.id, taskOfA.id)!.title, 'Task of A');
  });

  test('deleteTask through another vehicle\'s id returns false and deletes nothing', () => {
    assert.strictEqual(store.deleteTask(b.id, taskOfA.id), false);
    assert.deepStrictEqual(store.getTask(a.id, taskOfA.id), taskOfA);
  });
});

describe('deleting a vehicle', () => {
  test('deletes its tasks but not other vehicles\' tasks', () => {
    const a = store.createVehicle(vehicleData({ name: 'A' }));
    const b = store.createVehicle(vehicleData({ name: 'B' }));
    const taskOfA = store.createTask(a.id, taskData({ title: 'Task of A' }))!;
    const taskOfB = store.createTask(b.id, taskData({ title: 'Task of B' }));

    assert.strictEqual(store.deleteVehicle(a.id), true);

    assert.strictEqual(store.listTasks(a.id), null);
    assert.strictEqual(store.getTask(a.id, taskOfA.id), null);
    assert.deepStrictEqual(store.getVehicle(b.id), b);
    assert.deepStrictEqual(store.listTasks(b.id), [taskOfB]);
  });
});

describe('saving a done task raises the vehicle mileage', () => {
  let vehicle: Vehicle;
  beforeEach(() => {
    vehicle = store.createVehicle(vehicleData({ mileage: 120000 }));
  });
  const mileageOf = (v = vehicle) => store.getVehicle(v.id)!.mileage;
  const done = (mileageAtCompletion: number, extra: Partial<TaskData> = {}) =>
    taskData({ status: 'done', completedAt: '2026-12-01', mileageAtCompletion, ...extra });

  test('createTask raises it when the task mileage is higher', () => {
    store.createTask(vehicle.id, done(125000));
    assert.strictEqual(mileageOf(), 125000);
  });

  test('createTask leaves it alone when the task mileage is equal or lower', () => {
    store.createTask(vehicle.id, done(120000));
    store.createTask(vehicle.id, done(90000));
    assert.strictEqual(mileageOf(), 120000);
  });

  test('createTask with planned or in_progress status never changes it', () => {
    store.createTask(vehicle.id, taskData({ status: 'planned', mileageAtCompletion: 999999 }));
    store.createTask(vehicle.id, taskData({ status: 'in_progress', mileageAtCompletion: 999999 }));
    assert.strictEqual(mileageOf(), 120000);
  });

  test('updateTask raises it when a task becomes done', () => {
    const t = store.createTask(vehicle.id, taskData({ mileageAtCompletion: 130000, completedAt: '2026-12-01' }))!;
    assert.strictEqual(mileageOf(), 120000);

    store.updateTask(vehicle.id, t.id, { status: 'done' });

    assert.strictEqual(mileageOf(), 130000);
  });

  test('updateTask raises it when a done task gets a higher mileageAtCompletion', () => {
    const t = store.createTask(vehicle.id, done(125000))!;

    store.updateTask(vehicle.id, t.id, { mileageAtCompletion: 140000 });

    assert.strictEqual(mileageOf(), 140000);
  });

  test('updateTask does not lower it when a done task gets a lower mileageAtCompletion', () => {
    const t = store.createTask(vehicle.id, done(125000))!;

    store.updateTask(vehicle.id, t.id, { mileageAtCompletion: 100 });

    assert.strictEqual(mileageOf(), 125000);
  });

  test('updateTask on a task that is not done never changes it', () => {
    const t = store.createTask(vehicle.id, taskData({ status: 'in_progress' }))!;

    store.updateTask(vehicle.id, t.id, { mileageAtCompletion: 999999 });

    assert.strictEqual(mileageOf(), 120000);
  });

  test('moving a task away from done, or deleting it, does not lower it', () => {
    const t = store.createTask(vehicle.id, done(125000))!;

    store.updateTask(vehicle.id, t.id, { status: 'planned' });
    assert.strictEqual(mileageOf(), 125000);

    store.deleteTask(vehicle.id, t.id);
    assert.strictEqual(mileageOf(), 125000);
  });

  test('with several done tasks the highest wins', () => {
    store.createTask(vehicle.id, done(130000));
    store.createTask(vehicle.id, done(125000));
    store.createTask(vehicle.id, done(150000));
    assert.strictEqual(mileageOf(), 150000);
  });

  test('other vehicles are untouched', () => {
    const other = store.createVehicle(vehicleData({ name: 'Other', mileage: 5 }));

    store.createTask(vehicle.id, done(125000));

    assert.strictEqual(mileageOf(other), 5);
  });

  test('a done task without a numeric mileageAtCompletion never writes NaN or undefined', () => {
    store.createTask(vehicle.id, taskData({ status: 'done' }));
    // @ts-expect-error a non-number mileageAtCompletion, on purpose
    store.createTask(vehicle.id, taskData({ status: 'done', mileageAtCompletion: 'lots' }));
    store.createTask(vehicle.id, taskData({ status: 'done', mileageAtCompletion: NaN }));
    assert.strictEqual(mileageOf(), 120000);
  });

  test('a vehicle without a mileage gets the task mileage', () => {
    const v = store.createVehicle(vehicleData({ mileage: undefined }));
    store.createTask(v.id, done(500));
    assert.strictEqual(mileageOf(v), 500);
  });

  test('updateTask through the wrong vehicle returns null and raises nothing', () => {
    const other = store.createVehicle(vehicleData({ name: 'Other', mileage: 5 }));
    const t = store.createTask(vehicle.id, taskData({ mileageAtCompletion: 130000, completedAt: '2026-12-01' }))!;

    assert.strictEqual(store.updateTask(other.id, t.id, { status: 'done' }), null);

    assert.strictEqual(mileageOf(), 120000);
    assert.strictEqual(mileageOf(other), 5);
  });

  test('createTask for an unknown vehicle returns null and raises nothing', () => {
    assert.strictEqual(store.createTask('missing', done(999999)), null);
    assert.strictEqual(mileageOf(), 120000);
  });
});

describe('isolation', () => {
  test('two stores created with createStore() do not share data', () => {
    const s1 = createStore();
    const s2 = createStore();

    const v = s1.createVehicle(vehicleData());
    s1.createTask(v.id, taskData());

    assert.deepStrictEqual(s2.listVehicles(), []);
    assert.strictEqual(s2.getVehicle(v.id), null);
    assert.strictEqual(s2.listTasks(v.id), null);
    assert.strictEqual(s1.listVehicles().length, 1);
  });

  test('mutating a vehicle returned by createVehicle does not change the store', () => {
    const v = store.createVehicle(vehicleData());

    v.name = 'Mutated';
    v.mileage = 1;

    const stored = store.getVehicle(v.id)!;
    assert.strictEqual(stored.name, 'Daily');
    assert.strictEqual(stored.mileage, 120000);
  });

  test('mutating a vehicle returned by getVehicle/listVehicles/updateVehicle does not change the store', () => {
    const v = store.createVehicle(vehicleData());

    store.getVehicle(v.id)!.name = 'Mutated via get';
    store.listVehicles()[0].name = 'Mutated via list';
    store.updateVehicle(v.id, { year: 2016 })!.name = 'Mutated via update';
    // @ts-expect-error pushing junk into a returned array, on purpose
    store.listVehicles().push({ id: 'fake' });

    assert.strictEqual(store.getVehicle(v.id)!.name, 'Daily');
    assert.strictEqual(store.listVehicles().length, 1);
  });

  test('mutating a task returned by createTask/getTask/listTasks/updateTask does not change the store', () => {
    const v = store.createVehicle(vehicleData());
    const t = store.createTask(v.id, taskData())!;

    t.title = 'Mutated via create';
    store.getTask(v.id, t.id)!.title = 'Mutated via get';
    store.listTasks(v.id)![0].title = 'Mutated via list';
    store.updateTask(v.id, t.id, { priority: 'high' })!.title = 'Mutated via update';
    // @ts-expect-error pushing junk into a returned array, on purpose
    store.listTasks(v.id)!.push({ id: 'fake' });

    assert.strictEqual(store.getTask(v.id, t.id)!.title, 'Change oil');
    assert.strictEqual(store.listTasks(v.id)!.length, 1);
  });

  test('mutating the input object after create does not change the store', () => {
    const input = vehicleData();
    const v = store.createVehicle(input);

    input.name = 'Mutated input';

    assert.strictEqual(store.getVehicle(v.id)!.name, 'Daily');
  });
});
