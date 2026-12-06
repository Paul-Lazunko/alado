import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('a validator or transform that throws', () => {
  it('still answers with the field error, and the exception goes to the logger', async () => {
    const errors: Error[] = [];
    const field = (handler: (value: any) => any, transform?: (value: any) => any) => ({
      validation: { handler, error: { statusCode: 400, message: 'bad field' } },
      ...(transform ? { transform } : {}),
    });
    const app = new AladoServer(
      baseOptions('fix-validator-exceptions-1', {
        logger: { log: () => undefined, error: (e: Error) => errors.push(e) },
      }),
    );
    const route = (path: string, query: Record<string, any>) =>
      app.get(
        path,
        {
          title: path,
          options: { allowUnknownFields: false, isHidden: true },
          request: { query },
          response: { statusCode: 200, body: {} },
        },
        (request: any) => ({ statusCode: 200, body: request.query }),
      );
    route('/validator', { a: field((value) => value.missing.property) });
    route('/async-validator', { a: field(async () => Promise.reject(new Error('lookup failed'))) });
    route('/transform', {
      a: field(
        () => true,
        () => {
          throw new Error('cannot transform');
        },
      ),
    });
    route('/async-transform', {
      a: field(
        () => true,
        async () => {
          throw new Error('async transform failed');
        },
      ),
    });
    route('/fine', {
      a: field(
        (value) => value === 'ok',
        (value) => value.toUpperCase(),
      ),
    });
    const port = await listen(app);
    try {
      const expected: Record<string, RegExp> = {
        '/validator': /^The validator of query\.a threw: Cannot read properties of undefined/,
        '/async-validator': /^The validator of query\.a threw: lookup failed$/,
        '/transform': /^The transform of query\.a threw: cannot transform$/,
        '/async-transform': /^The transform of query\.a threw: async transform failed$/,
      };
      for (const [
        path,
        message,
      ] of Object.entries(expected)) {
        const r = await send(port, { path: `${path}?a=1` });
        assert.equal(r.status, 400, path);
        assert.deepEqual(r.json(), { message: 'bad field' });
        const error = errors.pop() as Error;
        assert.match(error.message, message);
        assert.ok(error.cause, 'the original exception is its cause');
      }
      // a refusal is not an exception: nothing is logged
      assert.equal((await send(port, { path: '/fine?a=no' })).status, 400);
      assert.deepEqual((await send(port, { path: '/fine?a=ok' })).json(), { a: 'OK' });
      assert.deepEqual(errors, []);
    } finally {
      await close(app);
    }
  });
});
