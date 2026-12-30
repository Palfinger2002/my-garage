import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mileageCorrectionFrom, newVehicleFrom, vehiclePatchFrom } from './requests.ts';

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
