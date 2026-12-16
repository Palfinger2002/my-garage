import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatMoney, formatMileage, toIsoDate } from './format.ts';

// uk-UA (checked with Node 24, ICU 78): U+00A0 (no-break space) is the thousands separator and
// goes before the hryvnia sign. The space before "км" is a plain space.

describe('formatMoney', () => {
  it('formats zero with two decimals', () => {
    assert.equal(formatMoney(0), '0,00\u00a0₴');
  });

  it('uses a comma for decimals and a no-break space for thousands', () => {
    assert.equal(formatMoney(1234.5), '1\u00a0234,50\u00a0₴');
  });

  it('rounds the float error of 0.1 + 0.2 to 0,30', () => {
    assert.equal(formatMoney(0.1 + 0.2), '0,30\u00a0₴');
  });

  it('groups large values', () => {
    assert.equal(formatMoney(1234567.89), '1\u00a0234\u00a0567,89\u00a0₴');
  });
});

describe('formatMileage', () => {
  it('formats zero', () => {
    assert.equal(formatMileage(0), '0 км');
  });

  it('groups thousands with a no-break space and keeps a plain space before км', () => {
    assert.equal(formatMileage(120500), '120\u00a0500 км');
  });

  it('shows no decimals', () => {
    assert.equal(formatMileage(120500.6), '120\u00a0501 км');
  });
});

describe('toIsoDate', () => {
  it('pads month and day', () => {
    assert.equal(toIsoDate(new Date(2026, 0, 5)), '2026-01-05');
  });

  it('does not pad two-digit month and day', () => {
    assert.equal(toIsoDate(new Date(2026, 11, 31)), '2026-12-31');
  });

  it('uses the local date, even a minute before midnight', () => {
    assert.equal(toIsoDate(new Date(2026, 5, 15, 23, 59, 59)), '2026-06-15');
  });

  it('uses the local date, even a minute after midnight', () => {
    assert.equal(toIsoDate(new Date(2026, 5, 15, 0, 1)), '2026-06-15');
  });
});
