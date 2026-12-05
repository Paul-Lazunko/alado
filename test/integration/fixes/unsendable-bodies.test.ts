import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context = (title: string): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
});

describe('a body JSON has no form for', () => {
  it('gets 500 and a log saying what to do, instead of {} for the client', async () => {
    const errors: Error[] = [];
    const app = new AladoServer(
      baseOptions('fix-unsendable-bodies-1', { logger: { log: () => undefined, error: (e: Error) => errors.push(e) } }),
    );
    const bodies: Record<string, unknown> = {
      map: new Map([
        [
          'a',
          1,
        ],
      ]),
      set: new Set([1]),
      weakmap: new WeakMap(),
      promise: Promise.resolve({ a: 1 }),
    };
    for (const [
      name,
      body,
    ] of Object.entries(bodies)) {
      app.get(`/${name}`, context(name), () => ({ statusCode: 200, body }));
    }
    app.get('/date', context('date'), () => ({ statusCode: 200, body: new Date(0) }));
    const port = await listen(app);
    try {
      const expected: Record<string, RegExp> = {
        map: /returned a body that is a Map \(convert it, e\.g\. Object\.fromEntries\(map\)\): it cannot be sent as JSON$/,
        set: /returned a body that is a Set/,
        weakmap: /returned a body that is a WeakMap or WeakSet/,
        promise: /returned a body that is a promise \(await it before returning the response\)/,
      };
      for (const [
        name,
        message,
      ] of Object.entries(expected)) {
        const r = await send(port, { path: `/${name}` });
        assert.equal(r.status, 500, name);
        const error = errors.pop() as Error;
        assert.match(error.message, new RegExp(`^Handler of GET /${name} `));
        assert.match(error.message, message);
      }
      // objects JSON can write keep working
      assert.equal((await send(port, { path: '/date' })).text, '"1970-01-01T00:00:00.000Z"');
    } finally {
      await close(app);
    }
  });
});
