import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, RequestLogContext } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context = (title: string, extra: Record<string, unknown> = {}): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
  ...extra,
});

describe('an error logged while a request is handled', () => {
  it('goes to logger.error with the method and path of the request, without its query string', async () => {
    const logged: [
      string,
      RequestLogContext | undefined,
    ][] = [];
    const app = new AladoServer(
      baseOptions('fix-log-context-1', {
        handlerTimeoutMs: 50,
        logger: {
          log: () => undefined,
          error: (e: Error, request?: RequestLogContext) =>
            logged.push([
              e.message,
              request,
            ]),
        },
      }),
    );
    app.get('/orders/:id', context('order', { options: { allowUnknownFields: true, isHidden: true } }), () => {
      throw new Error('db is down');
    });
    app.post(
      '/login',
      context('login', {
        options: { allowUnknownFields: true, isHidden: true },
        auth: {
          inputProperty: 'headers.authorization',
          outputProperty: 'auth.user',
          handler: () => {
            throw new Error('token service is down');
          },
          error: { statusCode: 401, message: 'Unauthorized' },
        },
      }),
      () => ({ statusCode: 200, body: {} }),
    );
    app.get('/slow', context('slow'), () => new Promise<never>(() => undefined));
    const port = await listen(app);
    try {
      assert.equal((await send(port, { path: '/orders/7?token=secret' })).status, 500);
      assert.equal((await send(port, { method: 'POST', path: '/login', headers: { Authorization: 'x' } })).status, 401);
      assert.equal((await send(port, { path: '/slow' })).status, 503);
      assert.deepEqual(logged, [
        [
          'db is down',
          { method: 'GET', path: '/orders/7' },
        ],
        [
          'token service is down',
          { method: 'POST', path: '/login' },
        ],
        [
          'Handler of GET /slow did not answer within 50 ms',
          { method: 'GET', path: '/slow' },
        ],
      ]);
    } finally {
      await close(app);
    }
  });

  it('still reaches a logger whose error method takes one argument', async () => {
    const messages: string[] = [];
    const app = new AladoServer(
      baseOptions('fix-log-context-2', {
        logger: { log: () => undefined, error: (e: Error) => messages.push(e.message) },
      }),
    );
    app.get('/a', context('a'), () => {
      throw new Error('boom');
    });
    const port = await listen(app);
    try {
      await send(port, { path: '/a' });
      assert.deepEqual(messages, ['boom']);
    } finally {
      await close(app);
    }
  });
});
