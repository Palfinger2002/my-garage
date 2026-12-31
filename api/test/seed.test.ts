import { test, describe } from 'node:test';
import assert from 'node:assert';
import { newTaskSchema, newVehicleSchema } from '@my-garage/shared';
import { createApp } from '../app.ts';
import { demoGarage } from '../db/demoData.ts';
import { createStore } from '../db/store.ts';
import request from './request.ts';

// The seed writes straight to the store, which checks nothing. So the data is checked here.
describe('the demo data follows the rules of the API', () => {
  for (const { id, tasks, ...vehicle } of demoGarage) {
    test(vehicle.name, () => {
      assert.deepStrictEqual(newVehicleSchema.parse(vehicle), vehicle);
      for (const { id: taskId, ...task } of tasks) {
        assert.deepStrictEqual(newTaskSchema.parse(task), task);
        if (task.status !== 'done') continue;
        assert.ok(task.completedAt !== undefined && task.mileageAtCompletion !== undefined, task.title);
        assert.ok(task.mileageAtCompletion <= vehicle.mileage, `${task.title}: above the vehicle's mileage`);
      }
    });
  }

  test('every id is different', () => {
    const ids = demoGarage.flatMap((v) => [v.id, ...v.tasks.map((t) => t.id)]);
    assert.strictEqual(new Set(ids).size, ids.length);
  });
});

test('the API shows the garage from the README screenshots', async () => {
  await createStore().replaceAll(demoGarage);
  const app = createApp();

  const { body: vehicles } = await request(app).get('/vehicles');
  assert.deepStrictEqual(
    vehicles.map((v: { name: string; mileage: number }) => [v.name, v.mileage]),
    [['Daily driver', 120000], ['City scooter', 24300], ['Weekend bike', 15800]],
  );
  const summary = await request(app).get(`/vehicles/${vehicles[0].id}/summary`);
  assert.deepStrictEqual(summary.body, { spent: 6050, planned: 11850.5 });
});
