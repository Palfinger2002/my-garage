import { test, describe } from 'node:test';
import assert from 'node:assert';
import {
  apiErrorSchema,
  mileageCorrectionSchema,
  newTaskSchema,
  newVehicleSchema,
  summarySchema,
  taskPatchSchema,
  taskSchema,
  vehiclePatchSchema,
  vehicleSchema,
} from '@my-garage/shared';

// A few examples per schema. Every error text and edge case is in validation.test.ts.

const vehicleBody = { type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla' };
const taskBody = { title: 'Change oil', category: 'maintenance' };
const vehicle = { id: 'v1', ...vehicleBody, mileage: 120000 };
const task = { id: 't1', vehicleId: 'v1', ...taskBody, status: 'planned', priority: 'medium' };

const examples = [
  {
    name: 'vehicleSchema',
    schema: vehicleSchema,
    valid: [vehicle, { ...vehicle, year: 2015 }],
    invalid: [vehicleBody, { ...vehicle, type: 'boat' }, { ...vehicle, year: null }],
  },
  {
    name: 'taskSchema',
    schema: taskSchema,
    valid: [task, { ...task, status: 'done', completedAt: '2026-12-01', mileageAtCompletion: 0 }],
    invalid: [taskBody, { ...task, status: undefined }, { ...task, completedAt: '2026-02-30' }],
  },
  {
    name: 'summarySchema',
    schema: summarySchema,
    valid: [{ spent: 0, planned: 80.5 }],
    invalid: [{ spent: 0 }, { spent: '0', planned: 0 }],
  },
  {
    name: 'apiErrorSchema',
    schema: apiErrorSchema,
    valid: [{ error: 'Vehicle not found' }],
    invalid: [{}, { error: 404 }],
  },
  {
    name: 'newVehicleSchema',
    schema: newVehicleSchema,
    valid: [{ ...vehicleBody, mileage: 0 }],
    invalid: [{ name: 'Daily' }, { ...vehicleBody, mileage: -1 }, { ...vehicleBody, year: null }],
  },
  {
    name: 'newTaskSchema',
    schema: newTaskSchema,
    valid: [{ ...taskBody, status: 'in_progress', priority: 'high', estimatedCost: 80 }],
    invalid: [{ title: 'Change oil' }, { ...taskBody, priority: 'urgent' }, { ...taskBody, notes: null }],
  },
  {
    name: 'vehiclePatchSchema',
    schema: vehiclePatchSchema,
    valid: [{}, { name: 'New' }, { year: null }],
    invalid: [{ name: null }, { mileage: null }, { year: 1899 }],
  },
  {
    name: 'mileageCorrectionSchema',
    schema: mileageCorrectionSchema,
    valid: [{ mileage: 0 }, { mileage: 100.5 }],
    invalid: [{}, { mileage: null }, { mileage: -1 }, { mileage: '5' }],
  },
  {
    name: 'taskPatchSchema',
    schema: taskPatchSchema,
    valid: [{}, { status: 'done' }, { actualCost: null, notes: null }],
    invalid: [{ title: null }, { status: null }, { actualCost: -1 }],
  },
];

for (const { name, schema, valid, invalid } of examples) {
  describe(name, () => {
    test('returns valid data unchanged', () => {
      for (const data of valid) assert.deepStrictEqual(schema.parse(data), data);
    });

    test('rejects invalid data', () => {
      for (const data of invalid) assert.strictEqual(schema.safeParse(data).success, false, JSON.stringify(data));
    });
  });
}

describe('defaults', () => {
  test('are filled in on create', () => {
    assert.deepStrictEqual(newVehicleSchema.parse(vehicleBody), { ...vehicleBody, mileage: 0 });
    assert.deepStrictEqual(newTaskSchema.parse(taskBody), { ...taskBody, status: 'planned', priority: 'medium' });
  });

  // In Zod, .partial() keeps .default(), so a default in the wrong schema would reset fields on PATCH.
  test('are never filled in on patch', () => {
    assert.deepStrictEqual(vehiclePatchSchema.parse({}), {});
    assert.deepStrictEqual(taskPatchSchema.parse({}), {});
  });
});

test('body schemas drop the server-set ids', () => {
  const ids = { id: 'x', vehicleId: 'y' };
  assert.deepStrictEqual(vehiclePatchSchema.parse(ids), {});
  assert.deepStrictEqual(taskPatchSchema.parse(ids), {});
  assert.ok(!('id' in newVehicleSchema.parse({ ...vehicleBody, ...ids })));
  const created = newTaskSchema.parse({ ...taskBody, ...ids });
  assert.ok(!('id' in created) && !('vehicleId' in created));
});
