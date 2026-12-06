import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send, sendJson } from '../../helpers/http';

const never = () => new Promise<never>(() => undefined);
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const context = (title: string, extra: Record<string, unknown> = {}): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
  ...extra,
});

describe('handlerTimeoutMs before the handler', () => {
  it('answers 503 when an auth handler, an access-control handler or an async validator never settles', async () => {
    const errors: string[] = [];
    let handled = 0;
    const app = new AladoServer(
      baseOptions('fix-timeout-before-handler-1', {
        handlerTimeoutMs: 100,
        logger: { log: () => undefined, error: (e: Error) => errors.push(e.message) },
      }),
    );
    const handler = () => {
      handled++;
      return { statusCode: 200, body: {} };
    };
    app.get(
      '/auth',
      context('auth', {
        auth: {
          inputProperty: 'headers.authorization',
          outputProperty: 'auth.user',
          handler: never,
          error: { statusCode: 401, message: 'no' },
        },
      }),
      handler,
    );
    app.get(
      '/acl',
      context('acl', {
        accessControl: [
          { inputProperty: 'headers.x-team', accessControlHandler: never, statusCode: 403, message: 'no' },
        ],
      }),
      handler,
    );
    app.get(
      '/validator',
      context('validator', {
        request: {
          query: {
            q: { validation: { handler: validate.custom(never).build(), error: { statusCode: 400, message: 'q' } } },
          },
        },
      }),
      handler,
    );
    const port = await listen(app);
    try {
      for (const [
        path,
        headers,
      ] of [
        [
          '/auth',
          { Authorization: 'token' },
        ],
        [
          '/acl',
          { 'X-Team': 'a' },
        ],
        [
          '/validator?q=1',
          {},
        ],
      ] as const) {
        const started = Date.now();
        const r = await send(port, { path, headers });
        assert.equal(r.status, 503, path);
        assert.deepEqual(r.json(), { message: 'Service Unavailable' });
        assert.ok(Date.now() - started < 1500, `${path} took ${Date.now() - started} ms`);
      }
      assert.equal(handled, 0);
      assert.deepEqual(errors, [
        'Handler of GET /auth did not answer within 100 ms',
        'Handler of GET /acl did not answer within 100 ms',
        'Handler of GET /validator did not answer within 100 ms',
      ]);
    } finally {
      await close(app);
    }
  });

  it('lets stop() finish instead of waiting for such a request for good', async () => {
    const app = new AladoServer(baseOptions('fix-timeout-before-handler-2', { handlerTimeoutMs: 100 }));
    app.get(
      '/auth',
      context('auth', {
        auth: {
          inputProperty: 'headers.authorization',
          outputProperty: 'auth.user',
          handler: never,
          error: { statusCode: 401, message: 'no' },
        },
      }),
      () => ({ statusCode: 200, body: {} }),
    );
    const port = await listen(app);
    const pending = send(port, { path: '/auth', headers: { Authorization: 'token' } });
    await pause(20);
    const stopped = await Promise.race([
      close(app).then(() => 'stopped'),
      pause(2000).then(() => 'still waiting'),
    ]);
    assert.equal(stopped, 'stopped');
    assert.equal((await pending).status, 503);
  });

  it('does not count the time a body takes to arrive, and does not fire after the answer', async () => {
    const app = new AladoServer(baseOptions('fix-timeout-before-handler-3', { handlerTimeoutMs: 150 }));
    const auth = {
      inputProperty: 'headers.authorization',
      outputProperty: 'auth.user',
      handler: async () => {
        await pause(100);
        return { id: 1 };
      },
      error: { statusCode: 401, message: 'no' },
    };
    app.post(
      '/items',
      context('items', {
        auth,
        request: {
          body: {
            name: {
              validation: {
                handler: validate
                  .custom(async (value: unknown) => {
                    await pause(30);
                    return typeof value === 'string';
                  })
                  .build(),
                error: { statusCode: 400, message: 'name' },
              },
            },
          },
        },
      }),
      async () => {
        await pause(10);
        return { statusCode: 201, body: { ok: true } };
      },
    );
    const port = await listen(app);
    try {
      // 100 + 30 + 10 ms of work: within 150 ms
      const r = await sendJson(port, 'POST', '/items', { name: 'a' }, { Authorization: 'token' });
      assert.equal(r.status, 201);
      // refused by validation after auth: the answer is the 400, and no 503 follows on the connection
      const refused = await sendJson(port, 'POST', '/items', { name: 5 }, { Authorization: 'token' });
      assert.equal(refused.status, 400);
      await pause(250);
      // the connection was not dropped by a deadline left behind
      assert.equal((await sendJson(port, 'POST', '/items', { name: 'b' }, { Authorization: 'token' })).status, 201);
    } finally {
      await close(app);
    }
  });
});
