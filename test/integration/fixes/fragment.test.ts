import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen } from '../../helpers/http';

function rawGet(port: number, target: string): Promise<string> {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    let received = '';
    socket.on('data', (chunk) => (received += chunk));
    socket.on('error', () => undefined);
    socket.on('close', () => resolve(received));
    socket.write(`GET ${target} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
  });
}

const body = (wire: string): unknown => JSON.parse(wire.slice(wire.indexOf('\r\n\r\n') + 4));

describe('a request target with a raw fragment', () => {
  it('is routed without it: the fragment never reaches a path parameter or a query value', async () => {
    const app = new AladoServer(baseOptions('fix-fragment-1'));
    app.get(
      '/users/:id',
      {
        title: 'user',
        options: { allowUnknownFields: true, isHidden: true },
        request: {},
        response: { statusCode: 200, body: {} },
      },
      (request: any) => ({ statusCode: 200, body: { path: request.path, query: request.query, url: request.url } }),
    );
    const port = await listen(app);
    try {
      assert.deepEqual(body(await rawGet(port, '/users/7#section')), { path: { id: '7' }, query: {}, url: '/users/7' });
      assert.deepEqual(body(await rawGet(port, '/users/7?tab=a#b')), {
        path: { id: '7' },
        query: { tab: 'a' },
        url: '/users/7?tab=a',
      });
      // an encoded # is data, as before
      assert.deepEqual(body(await rawGet(port, '/users/a%23b')), {
        path: { id: 'a#b' },
        query: {},
        url: '/users/a%23b',
      });
    } finally {
      await close(app);
    }
  });
});
