import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen } from '../../helpers/http';

/** Sends the head of a request with Expect: 100-continue and returns the first status line it gets. */
function firstAnswer(
  port: number,
  head: string,
): Promise<{ first: string; socket: net.Socket; received: () => string }> {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    let data = '';
    socket.on('error', () => undefined);
    socket.on('data', (chunk) => {
      const before = data;
      data += chunk;
      if (!before) {
        resolve({ first: data.split('\r\n')[0], socket, received: () => data });
      }
    });
    socket.write(head);
  });
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('a request with Expect: 100-continue', () => {
  const auth = {
    inputProperty: 'headers.authorization',
    outputProperty: 'auth.user',
    handler: (token: string) => (token === 'good' ? { id: 1 } : null),
    error: { statusCode: 401, message: 'Unauthorized' },
  };

  async function server(appId: string): Promise<{ app: AladoServer; port: number }> {
    const app = new AladoServer(baseOptions(appId, { maxBodySizeBytes: 1000 }));
    app.post(
      '/upload',
      {
        title: 'upload',
        options: { allowUnknownFields: true, isHidden: true },
        auth,
        request: {},
        response: { statusCode: 200, body: {} },
      },
      (request: any) => ({ statusCode: 200, body: { got: request.body } }),
    );
    return { app, port: await listen(app) };
  }

  const head = (length: number, token: string) =>
    `POST /upload HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: ${length}\r\n` +
    `Authorization: ${token}\r\nExpect: 100-continue\r\n\r\n`;

  it('is refused without a 100 Continue when its body is over the limit or its credentials are refused', async () => {
    const { app, port } = await server('fix-expect-continue-1');
    try {
      for (const [
        length,
        token,
        status,
      ] of [
        [
          5_000_000,
          'good',
          '413',
        ],
        [
          10,
          'bad',
          '401',
        ],
      ] as const) {
        const { first, socket } = await firstAnswer(port, head(length, token));
        socket.destroy();
        assert.match(first, new RegExp(`^HTTP/1\\.1 ${status} `), `${length} ${token}`);
      }
    } finally {
      await close(app);
    }
  });

  it('gets its 100 Continue when the body is read, and then its answer', async () => {
    const { app, port } = await server('fix-expect-continue-2');
    try {
      const body = '{"a":1}';
      const { first, socket, received } = await firstAnswer(port, head(body.length, 'good'));
      assert.equal(first, 'HTTP/1.1 100 Continue');
      socket.write(body);
      await pause(200);
      socket.destroy();
      assert.match(received(), /HTTP\/1\.1 200 OK[\s\S]*\{"got":\{"a":1\}\}$/);
    } finally {
      await close(app);
    }
  });
});
