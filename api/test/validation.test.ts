import { test, describe } from 'node:test';
import assert from 'node:assert';
import { validateMileageCorrection, validateTask, validateVehicle } from '../validation.ts';

// Locks the exact error texts and the returned values. The web app shows these texts to the user, and
// the route tests mostly check only that error is a string.

const vehicle = { type: 'car', name: 'Daily', make: 'Toyota', model: 'Corolla' };
const task = { title: 'Change oil', category: 'maintenance' };

const NOT_AN_OBJECT = 'Request body must be a JSON object';
const COMPLETED_AT = 'completedAt must be an ISO date (YYYY-MM-DD) or timestamp';
const maxYear = () => new Date().getFullYear() + 1;
const yearError = () => `year must be an integer between 1900 and ${maxYear()}`;

// field, error text, invalid values. null is tested separately: on PATCH it can mean "remove".
type Case = [field: string, error: string, invalid: unknown[]];

const vehicleCases: Case[] = [
  ['type', 'type must be one of: car, scooter, motorcycle', ['truck', '', 'Car', 1, ['car']]],
  ['name', 'name must be a non-empty string', ['', '   ', 1, {}]],
  ['make', 'make must be a non-empty string', ['', '   ', 1, {}]],
  ['model', 'model must be a non-empty string', ['', '   ', 1, {}]],
  ['year', yearError(), [1899, maxYear() + 1, 2015.5, '2015', NaN, Infinity]],
  ['mileage', 'mileage must be a number >= 0', [-1, '100', NaN, Infinity, true]],
];

const taskCases: Case[] = [
  ['title', 'title must be a non-empty string', ['', '   ', 1, {}]],
  ['category', 'category must be one of: repair, replace, upgrade, maintenance', ['wash', '', 1]],
  ['status', 'status must be one of: planned, in_progress, done', ['finished', '', 1]],
  ['priority', 'priority must be one of: low, medium, high', ['urgent', '', 1]],
  ['estimatedCost', 'estimatedCost must be a number >= 0', [-1, '80', NaN, Infinity]],
  ['actualCost', 'actualCost must be a number >= 0', [-1, '80', NaN, Infinity]],
  ['completedAt', COMPLETED_AT, ['', 'yesterday', '2026-02-30', '2026-12-01T10:30:00', 1764547200000]],
  ['mileageAtCompletion', 'mileageAtCompletion must be a number >= 0', [-1, '100', NaN, Infinity]],
  ['notes', 'notes must be a string', [1, {}, ['a']]],
];

const resources = [
  {
    name: 'validateVehicle',
    create: (body: unknown) => validateVehicle(body),
    patch: (body: unknown) => validateVehicle(body, { partial: true }),
    valid: vehicle,
    cases: vehicleCases,
    required: ['type', 'name', 'make', 'model'],
    clearable: ['year'],
  },
  {
    name: 'validateTask',
    create: (body: unknown) => validateTask(body),
    patch: (body: unknown) => validateTask(body, { partial: true }),
    valid: task,
    cases: taskCases,
    required: ['title', 'category'],
    clearable: ['estimatedCost', 'actualCost', 'completedAt', 'mileageAtCompletion', 'notes'],
  },
];

for (const { name, create, patch, valid, cases, required, clearable } of resources) {
  describe(name, () => {
    test('a body that is not an object', () => {
      for (const body of [undefined, null, [], [valid], 'text', 1, true]) {
        assert.deepStrictEqual(create(body), { error: NOT_AN_OBJECT });
        assert.deepStrictEqual(patch(body), { error: NOT_AN_OBJECT });
      }
    });

    for (const [field, error, invalid] of cases) {
      test(`${field}: an invalid value gives the same text on create and patch`, () => {
        for (const value of invalid) {
          assert.deepStrictEqual(create({ ...valid, [field]: value }), { error });
          assert.deepStrictEqual(patch({ [field]: value }), { error });
        }
      });

      test(`${field}: null`, () => {
        assert.deepStrictEqual(create({ ...valid, [field]: null }), { error });
        const expected = clearable.includes(field) ? { value: { [field]: null } } : { error };
        assert.deepStrictEqual(patch({ [field]: null }), expected);
      });
    }

    for (const field of required) {
      test(`${field}: missing is an error on create only`, () => {
        assert.deepStrictEqual(create({ ...valid, [field]: undefined }), { error: `${field} is required` });
        assert.deepStrictEqual(patch({}), { value: {} });
      });
    }

    test('several wrong fields: the first one in the field order is reported, not in the body order', () => {
      const allInvalid = cases.map(([field, , invalid]) => [field, invalid[0]] as const);
      // Drop the first field one by one, so every field gets its turn to be the first wrong one.
      cases.forEach(([, error], i) => {
        const body = Object.fromEntries(allInvalid.slice(i).reverse());
        assert.deepStrictEqual(create({ ...valid, ...body }), { error });
        assert.deepStrictEqual(patch(body), { error });
      });
    });

    test('a missing field and an invalid one: the field order still decides', () => {
      const [first, second] = required;
      const secondError = cases.find(([field]) => field === second)?.[1];
      assert.deepStrictEqual(create({ [second]: '' }), { error: `${first} is required` });
      assert.deepStrictEqual(create({ [first]: valid[first as keyof typeof valid], [second]: '' }), {
        error: secondError,
      });
    });

    test('unknown fields and server-set ids are dropped', () => {
      const extra = { id: 'x', vehicleId: 'y', color: 'red' };
      const { value } = create({ ...valid, ...extra });
      assert.ok(value);
      for (const field of Object.keys(extra)) assert.ok(!(field in value), field);
      assert.deepStrictEqual(patch(extra), { value: {} });
    });
  });
}

describe('valid values', () => {
  test('vehicle: mileage defaults to 0 on create, and no default on patch', () => {
    assert.deepStrictEqual(validateVehicle(vehicle), { value: { ...vehicle, mileage: 0 } });
    assert.deepStrictEqual(validateVehicle({ name: 'New' }, { partial: true }), { value: { name: 'New' } });
  });

  test('task: status and priority have defaults on create, and no defaults on patch', () => {
    assert.deepStrictEqual(validateTask(task), { value: { ...task, status: 'planned', priority: 'medium' } });
    assert.deepStrictEqual(validateTask({ title: 'New' }, { partial: true }), { value: { title: 'New' } });
  });

  test('sent values win over the defaults', () => {
    const fullVehicle = { ...vehicle, year: 2015, mileage: 120000.5 };
    const fullTask = {
      ...task,
      status: 'done',
      priority: 'high',
      estimatedCost: 0,
      actualCost: 75.5,
      completedAt: '2026-12-01T10:30:00+02:00',
      mileageAtCompletion: 0,
      notes: '',
    };
    assert.deepStrictEqual(validateVehicle(fullVehicle), { value: fullVehicle });
    assert.deepStrictEqual(validateTask(fullTask), { value: fullTask });
  });

  test('text is kept as sent, not trimmed', () => {
    const name = '  Daily ';
    const title = ' Change oil  ';
    assert.deepStrictEqual(validateVehicle({ name }, { partial: true }), { value: { name } });
    assert.deepStrictEqual(validateTask({ title }, { partial: true }), { value: { title } });
  });

  test('the year limit follows the current date, it is not fixed when the server starts', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2040-06-15T00:00:00Z') });
    assert.deepStrictEqual(validateVehicle({ year: 2041 }, { partial: true }), { value: { year: 2041 } });
    assert.deepStrictEqual(validateVehicle({ year: 2042 }, { partial: true }), {
      error: 'year must be an integer between 1900 and 2041',
    });
  });
});

describe('maximum lengths, on create and patch', () => {
  const limits = [
    { field: 'name', max: 50, valid: vehicle, validate: validateVehicle },
    { field: 'make', max: 50, valid: vehicle, validate: validateVehicle },
    { field: 'model', max: 50, valid: vehicle, validate: validateVehicle },
    { field: 'title', max: 100, valid: task, validate: validateTask },
    { field: 'notes', max: 1000, valid: task, validate: validateTask },
  ];

  for (const { field, max, valid, validate } of limits) {
    test(`${field}: ${max} characters are allowed, one more is not`, () => {
      const longest = 'a'.repeat(max);
      const created = validate({ ...valid, [field]: longest });
      assert.strictEqual(created.error, undefined);
      assert.deepStrictEqual(validate({ [field]: longest }, { partial: true }), { value: { [field]: longest } });

      const error = `${field} must be at most ${max} characters`;
      assert.deepStrictEqual(validate({ ...valid, [field]: `${longest}a` }), { error });
      assert.deepStrictEqual(validate({ [field]: `${longest}a` }, { partial: true }), { error });
    });
  }

  test('a long text of only spaces is still reported as empty', () => {
    assert.deepStrictEqual(validateVehicle({ ...vehicle, name: ' '.repeat(51) }), {
      error: 'name must be a non-empty string',
    });
  });

  // A timestamp may have any number of decimals in its seconds.
  test('completedAt: 40 characters are allowed, one more is not', () => {
    const longest = `2026-12-01T10:30:00.${'1'.repeat(19)}Z`;
    const tooLong = `2026-12-01T10:30:00.${'1'.repeat(20)}Z`;
    assert.strictEqual(longest.length, 40);
    const error = 'completedAt must be at most 40 characters';

    assert.strictEqual(validateTask({ ...task, completedAt: longest }).value?.completedAt, longest);
    assert.deepStrictEqual(validateTask({ ...task, completedAt: tooLong }), { error });
    assert.deepStrictEqual(validateTask({ completedAt: tooLong }, { partial: true }), { error });
  });

  test('completedAt: a long text that is not a date keeps the date error', () => {
    assert.deepStrictEqual(validateTask({ ...task, completedAt: 'a'.repeat(41) }), { error: COMPLETED_AT });
  });
});

describe('completedAt can not be in the future', () => {
  const FUTURE = 'completedAt can not be in the future';
  const checkBoth = (completedAt: string, error?: string) => {
    const created = validateTask({ ...task, completedAt });
    const patched = validateTask({ completedAt }, { partial: true });
    if (error !== undefined) {
      assert.deepStrictEqual(created, { error }, completedAt);
      assert.deepStrictEqual(patched, { error }, completedAt);
    } else {
      assert.strictEqual(created.value?.completedAt, completedAt);
      assert.deepStrictEqual(patched, { value: { completedAt } });
    }
  };

  // Tomorrow (UTC) is allowed: in timezones ahead of UTC it can already be today.
  test('the end of tomorrow in UTC is the limit, on create and patch', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2040-06-15T18:00:00Z') });

    for (const allowed of [
      '2040-06-15',
      '2040-06-16',
      '2040-06-16T23:59:59.999Z',
      '2040-06-17T00:30:00+02:00', // still June 16 in UTC
    ]) {
      checkBoth(allowed);
    }
    for (const future of [
      '2040-06-17',
      '2040-06-17T00:00:00Z',
      '2040-06-16T23:30:00-02:00', // already June 17 in UTC
      '2041-01-01',
    ]) {
      checkBoth(future, FUTURE);
    }
  });

  test('the limit follows the current date, it is not fixed when the server starts', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: new Date('2040-12-30T23:59:59Z') });
    checkBoth('2041-01-01', FUTURE);
    t.mock.timers.setTime(new Date('2040-12-31T00:00:00Z').getTime());
    checkBoth('2041-01-01');
  });

  test('an impossible future date is reported as a wrong date', () => {
    checkBoth('9999-02-30', COMPLETED_AT);
  });
});

describe('validateMileageCorrection', () => {
  test('returns only the mileage', () => {
    assert.deepStrictEqual(validateMileageCorrection({ mileage: 0 }), { value: { mileage: 0 } });
    assert.deepStrictEqual(validateMileageCorrection({ mileage: 5.5, name: 'x', id: 'y' }), { value: { mileage: 5.5 } });
  });

  test('the mileage is required', () => {
    assert.deepStrictEqual(validateMileageCorrection({}), { error: 'mileage is required' });
  });

  test('an invalid mileage', () => {
    for (const mileage of [-1, '100', NaN, Infinity, true, null]) {
      assert.deepStrictEqual(validateMileageCorrection({ mileage }), { error: 'mileage must be a number >= 0' });
    }
  });

  test('a body that is not an object', () => {
    for (const body of [undefined, null, [], 'text', 1]) {
      assert.deepStrictEqual(validateMileageCorrection(body), { error: NOT_AN_OBJECT });
    }
  });
});
