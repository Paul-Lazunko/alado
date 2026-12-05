import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HttpError } from '../../src';

describe('new HttpError with a status that is not an error status', () => {
  it('throws where it is built, instead of a generic 500 when it is thrown', () => {
    for (const status of [
      200,
      302,
      399,
      600,
      99,
      404.5,
      NaN,
      '404' as any,
      undefined as any,
    ]) {
      assert.throws(
        () => new HttpError(status, 'x'),
        (error: unknown) =>
          error instanceof RangeError &&
          /^HttpError statusCode should be a whole number from 400 to 599, got /.test(error.message),
        String(status),
      );
    }
  });

  it('accepts every status from 400 to 599', () => {
    for (const status of [
      400,
      404,
      429,
      451,
      500,
      503,
      599,
    ]) {
      const error = new HttpError(status, 'x');
      assert.equal(error.statusCode, status);
      assert.equal(error.name, 'HttpError');
      assert.ok(error instanceof Error);
    }
  });
});
