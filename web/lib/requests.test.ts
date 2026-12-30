import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  donePatchFrom,
  mileageCorrectionFrom,
  newTaskFrom,
  newVehicleFrom,
  taskPatchFrom,
  vehiclePatchFrom,
} from './requests.ts';

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

const vehicle = { type: 'scooter', name: 'Daily', make: 'Honda', model: 'Dio', year: '2015', mileage: '1000' };

describe('newVehicleFrom', () => {
  it('builds the body from the form', () => {
    assert.deepEqual(newVehicleFrom(form(vehicle)), { ...vehicle, year: 2015, mileage: 1000 });
  });

  it('leaves out an empty year and mileage', () => {
    const body = newVehicleFrom(form({ ...vehicle, year: '', mileage: '' }));
    assert.equal(body.year, undefined);
    assert.equal(body.mileage, undefined);
  });

  it('passes an empty name on, so the API can reject it', () => {
    assert.equal(newVehicleFrom(form({ ...vehicle, name: '' })).name, '');
  });
});

describe('vehiclePatchFrom', () => {
  it('builds the body from the form', () => {
    assert.deepEqual(vehiclePatchFrom(form(vehicle)), { ...vehicle, year: 2015, mileage: 1000 });
  });

  it('sends an empty year as null, which removes it', () => {
    assert.equal(vehiclePatchFrom(form({ ...vehicle, year: '' })).year, null);
  });

  it('throws for a year that is not a number, instead of removing it', () => {
    assert.throws(() => vehiclePatchFrom(form({ ...vehicle, year: 'abc' })), { message: 'Year must be a number' });
  });

  it('throws for an empty mileage: it can not be removed', () => {
    assert.throws(() => vehiclePatchFrom(form({ ...vehicle, mileage: '' })), { message: 'Mileage is required' });
  });

  it('leaves out an unknown type, so the vehicle keeps its own', () => {
    assert.equal(vehiclePatchFrom(form({ ...vehicle, type: 'boat' })).type, undefined);
  });
});

describe('mileageCorrectionFrom', () => {
  it('reads the mileage', () => {
    assert.deepEqual(mileageCorrectionFrom(form({ mileage: '900,5' })), { mileage: 900.5 });
  });

  it('throws when it is empty or not a number', () => {
    assert.throws(() => mileageCorrectionFrom(form({ mileage: ' ' })), { message: 'Mileage is required' });
    assert.throws(() => mileageCorrectionFrom(form({ mileage: 'abc' })), { message: 'Mileage must be a number' });
  });
});

describe('newTaskFrom', () => {
  const task = { title: 'Change oil', category: 'maintenance', priority: 'high', estimatedCost: '12,5', notes: ' 5W-30 ' };

  it('builds the body from the form', () => {
    assert.deepEqual(newTaskFrom(form(task)), { ...task, estimatedCost: 12.5, notes: '5W-30' });
  });

  it('leaves out an empty estimated cost and notes', () => {
    const body = newTaskFrom(form({ ...task, estimatedCost: '', notes: ' ' }));
    assert.equal(body.estimatedCost, undefined);
    assert.equal(body.notes, undefined);
  });
});

describe('taskPatchFrom', () => {
  const task = {
    title: 'Change oil',
    category: 'maintenance',
    priority: 'high',
    estimatedCost: '80',
    actualCost: '75',
    completedAt: '2026-12-01',
    mileageAtCompletion: '1500',
    notes: 'note',
  };

  it('builds the body from the form', () => {
    assert.deepEqual(taskPatchFrom(form(task), '2026-11-30'), {
      ...task,
      estimatedCost: 80,
      actualCost: 75,
      mileageAtCompletion: 1500,
    });
  });

  it('sends empty optional fields as null, which removes them', () => {
    const empty = { estimatedCost: '', actualCost: '', completedAt: '', mileageAtCompletion: '', notes: '' };
    const body = taskPatchFrom(form({ ...task, ...empty }), '2026-12-01');
    assert.equal(body.estimatedCost, null);
    assert.equal(body.actualCost, null);
    assert.equal(body.completedAt, null);
    assert.equal(body.mileageAtCompletion, null);
    assert.equal(body.notes, null);
  });

  it('leaves out an unchanged date, so the time of a full timestamp is not lost', () => {
    assert.equal(taskPatchFrom(form(task), '2026-12-01').completedAt, undefined);
  });

  it('throws for a cost that is not a number, instead of removing it', () => {
    assert.throws(() => taskPatchFrom(form({ ...task, estimatedCost: 'abc' }), ''), {
      message: 'Estimated cost must be a number',
    });
  });
});

describe('donePatchFrom', () => {
  it('builds the body from the form', () => {
    assert.deepEqual(donePatchFrom(form({ completedAt: '2026-12-01', mileageAtCompletion: '1500', actualCost: '75' })), {
      status: 'done',
      completedAt: '2026-12-01',
      mileageAtCompletion: 1500,
      actualCost: 75,
    });
  });

  it('sends empty fields as null: old values must not be reused', () => {
    assert.deepEqual(donePatchFrom(form({ completedAt: '', mileageAtCompletion: '', actualCost: '' })), {
      status: 'done',
      completedAt: null,
      mileageAtCompletion: null,
      actualCost: null,
    });
  });
});
