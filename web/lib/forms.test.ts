import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseOptionalNumber } from './forms.ts';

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
