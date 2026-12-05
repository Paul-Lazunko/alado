import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context = (title: string): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
});

describe('a handler that answers with an informational status (1xx)', () => {
  it('gets 500 and a log naming the route, instead of a response that never ends', async () => {
    const errors: Error[] = [];
    let stream: Readable | undefined;
    const app = new AladoServer(
      baseOptions('fix-informational-status-1', {
        logger: { log: () => undefined, error: (e: Error) => errors.push(e) },
        hooks: {
          beforeSend: (request: any, response: any) =>
            request.url === '/hook' ? { ...response, statusCode: 102 } : undefined,
        },
      }),
    );
    for (const status of [
      100,
      103,
      199,
    ]) {
      app.get(`/s${status}`, context(`s${status}`), () => ({ statusCode: status, body: { a: 1 } }));
    }
    app.get('/stream', context('stream'), () => {
      stream = Readable.from(['never sent']);
      return { statusCode: 101, body: stream as any };
    });
    app.get('/hook', context('hook'), () => ({ statusCode: 200, body: {} }));
    app.get('/ok', context('ok'), () => ({ statusCode: 200, body: {} }));
    const port = await listen(app);
    try {
      for (const status of [
        100,
        103,
        199,
      ]) {
        const r = await send(port, { path: `/s${status}` });
        assert.equal(r.status, 500, String(status));
        assert.deepEqual(r.json(), { message: 'Internal Server Error' });
        assert.equal(
          errors.pop()?.message,
          `Handler of GET /s${status} returned a response with statusCode ${status}: an informational status (1xx) ` +
            `cannot be the final answer to a request, use 200 to 599`,
        );
      }
      assert.equal((await send(port, { path: '/stream' })).status, 500);
      assert.equal(stream?.destroyed, true);
      assert.equal((await send(port, { path: '/hook' })).status, 500);
      assert.match(
        errors.pop()?.message as string,
        /^A beforeSend hook of GET \/hook returned a response with statusCode 102/,
      );
      assert.equal((await send(port, { path: '/ok' })).status, 200);
    } finally {
      await close(app);
    }
  });
});
