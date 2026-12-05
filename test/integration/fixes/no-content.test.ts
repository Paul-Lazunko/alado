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

describe('204 and 304 responses', () => {
  it('carry no body and no Content-Type of their own, whatever the handler returned', async () => {
    let stream: Readable | undefined;
    const app = new AladoServer(baseOptions('fix-no-content-1'));
    app.delete('/object', context('object'), () => ({ statusCode: 204, body: { deleted: true } }));
    app.get('/not-modified', context('not-modified'), () => ({ statusCode: 304, body: { a: 1 } }));
    app.delete('/stream', context('stream'), () => {
      stream = Readable.from(['abc']);
      return { statusCode: 204, body: stream as any };
    });
    app.delete('/typed', context('typed'), () => ({ statusCode: 204, headers: { 'Content-Type': 'text/plain' } }));
    const port = await listen(app);
    try {
      for (const [
        method,
        path,
        status,
      ] of [
        [
          'DELETE',
          '/object',
          204,
        ],
        [
          'GET',
          '/not-modified',
          304,
        ],
        [
          'DELETE',
          '/stream',
          204,
        ],
      ] as const) {
        const r = await send(port, { method, path });
        assert.equal(r.status, status, path);
        assert.equal(r.text, '', path);
        assert.equal(r.headers['content-type'], undefined, path);
        assert.equal(r.headers['content-length'], undefined, path);
      }
      assert.equal(stream?.destroyed, true);
      // a type the handler sets itself is its own business
      assert.equal((await send(port, { method: 'DELETE', path: '/typed' })).headers['content-type'], 'text/plain');
    } finally {
      await close(app);
    }
  });
});
