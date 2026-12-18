import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { clearableText, dateInputValue, parseClearableNumber, parseOptionalNumber } from './forms.ts';

describe('parseOptionalNumber', () => {
  it('returns undefined for an empty string, so the field is left out of the request', () => {
    assert.equal(parseOptionalNumber(''), undefined);
  });

  it('returns undefined for whitespace only', () => {
    assert.equal(parseOptionalNumber('   '), undefined);
  });

  it('parses a decimal number', () => {
    assert.equal(parseOptionalNumber('12.5'), 12.5);
  });

  it('accepts a comma as the decimal separator (uk-UA)', () => {
    assert.equal(parseOptionalNumber('12,5'), 12.5);
  });

  it('accepts a comma with two decimals', () => {
    assert.equal(parseOptionalNumber('1650,50'), 1650.5);
  });

  it('returns NaN when there is more than one comma', () => {
    assert.ok(Number.isNaN(parseOptionalNumber('1,2,3')));
  });

  it('keeps 0 as 0, not undefined', () => {
    assert.equal(parseOptionalNumber('0'), 0);
  });

  it('ignores spaces around the number', () => {
    assert.equal(parseOptionalNumber(' 80 '), 80);
  });

  it('returns NaN for text, so the API can reject it', () => {
    assert.ok(Number.isNaN(parseOptionalNumber('abc')));
  });
});

// Edit forms send PATCH, where null removes a field. So an empty input must give null, and bad text
// must never become null (JSON.stringify(NaN) is null, which would silently remove the field).
describe('parseClearableNumber', () => {
  it('returns null for an empty string, so the field is removed', () => {
    assert.equal(parseClearableNumber('', 'Estimated cost'), null);
  });

  it('returns null for whitespace only', () => {
    assert.equal(parseClearableNumber('   ', 'Estimated cost'), null);
  });

  it('parses a decimal number', () => {
    assert.equal(parseClearableNumber('12.5', 'Estimated cost'), 12.5);
  });

  it('accepts a comma as the decimal separator (uk-UA)', () => {
    assert.equal(parseClearableNumber('1650,50', 'Estimated cost'), 1650.5);
  });

  it('keeps 0 as 0, not null', () => {
    assert.equal(parseClearableNumber('0', 'Estimated cost'), 0);
  });

  it('ignores spaces around the number', () => {
    assert.equal(parseClearableNumber(' 80 ', 'Estimated cost'), 80);
  });

  it('throws "<label> must be a number" for text, instead of returning NaN or null', () => {
    assert.throws(() => parseClearableNumber('abc', 'Estimated cost'), {
      message: 'Estimated cost must be a number',
    });
  });

  it('throws when there is more than one comma', () => {
    assert.throws(() => parseClearableNumber('1,2,3', 'Mileage'), { message: 'Mileage must be a number' });
  });

  it('throws for Infinity and numbers too big to store (JSON.stringify turns them into null too)', () => {
    for (const text of ['Infinity', '-Infinity', '1e999']) {
      assert.throws(() => parseClearableNumber(text, 'Mileage'), { message: 'Mileage must be a number' }, text);
    }
  });

  it('does not judge the range: a negative number is passed on for the API to reject', () => {
    assert.equal(parseClearableNumber('-5', 'Estimated cost'), -5);
  });
});

describe('clearableText', () => {
  it('returns null for an empty string, so the field is removed', () => {
    assert.equal(clearableText(''), null);
  });

  it('returns null for whitespace only', () => {
    assert.equal(clearableText(' \n '), null);
  });

  it('returns the text trimmed', () => {
    assert.equal(clearableText('  synthetic 5W-30 '), 'synthetic 5W-30');
  });
});

// A date input only holds YYYY-MM-DD. The edit task form shows this value and compares it on save,
// so both places must get the same text.
describe('dateInputValue', () => {
  it('returns an empty string when there is no date', () => {
    assert.equal(dateInputValue(undefined), '');
  });

  it('keeps a YYYY-MM-DD date as it is', () => {
    assert.equal(dateInputValue('2026-03-14'), '2026-03-14');
  });

  it('keeps only the date part of a full timestamp', () => {
    assert.equal(dateInputValue('2026-03-14T09:30:00.000Z'), '2026-03-14');
  });
});
