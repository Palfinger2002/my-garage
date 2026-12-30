import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORY_LABELS, PRIORITY_LABELS, STATUS_LABELS, VEHICLE_TYPE_LABELS } from './labels.ts';

// deepEqual also fails on a missing or an extra value.

describe('CATEGORY_LABELS', () => {
  it('has a readable label for every category', () => {
    assert.deepEqual(CATEGORY_LABELS, {
      repair: 'Repair',
      replace: 'Replace',
      upgrade: 'Upgrade',
      maintenance: 'Maintenance',
    });
  });
});

describe('STATUS_LABELS', () => {
  it('has a readable label for every status', () => {
    assert.deepEqual(STATUS_LABELS, { planned: 'Planned', in_progress: 'In progress', done: 'Done' });
  });
});

describe('PRIORITY_LABELS', () => {
  it('has a readable label for every priority', () => {
    assert.deepEqual(PRIORITY_LABELS, { low: 'Low', medium: 'Medium', high: 'High' });
  });
});

describe('VEHICLE_TYPE_LABELS', () => {
  it('has a readable label for every vehicle type', () => {
    assert.deepEqual(VEHICLE_TYPE_LABELS, { car: 'Car', scooter: 'Scooter', motorcycle: 'Motorcycle' });
  });
});
