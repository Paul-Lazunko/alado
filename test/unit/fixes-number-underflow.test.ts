import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, toNumericInput } from '../../src/helpers/validate/built-in/numeric-input';

describe('a numeric text too small for a number', () => {
  it('is not converted to 0', () => {
    for (const text of [
      '1e-400',
      '-2.5e-330',
      '0.000_1e-400',
      '9e-325',
    ]) {
      assert.equal(parseNumber(text), undefined, text);
      assert.equal(toNumericInput('number', text), text, text);
    }
  });

  it('leaves zero and small numbers that fit as they were', () => {
    assert.equal(parseNumber('0'), 0);
    assert.equal(parseNumber('0.0e-400'), 0);
    assert.ok(Object.is(parseNumber('-0'), -0));
    assert.equal(parseNumber('5e-324'), 5e-324);
    assert.equal(parseNumber('1e-10'), 1e-10);
  });
});
