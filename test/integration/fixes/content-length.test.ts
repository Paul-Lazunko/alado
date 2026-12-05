import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { Readable } from 'node:stream';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context = (title: string): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
});

/** Everything the server writes on one connection for `requests`, read until it is quiet. */
function exchange(port: number, requests: string, waitMs: number = 400): Promise<string> {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    let received = '';
    socket.on('data', (chunk) => (received += chunk));
    socket.on('error', () => undefined);
    socket.write(requests);
    setTimeout(() => {
      socket.destroy();
      resolve(received);
    }, waitMs);
  });
}

describe('a Content-Length set by the handler', () => {
  it('is checked against the body: a mismatch is answered with 500 and logged', async () => {
    const errors: Error[] = [];
    const app = new AladoServer(
      baseOptions('fix-content-length-1', { logger: { log: () => undefined, error: (e: Error) => errors.push(e) } }),
    );
    app.get('/short', context('short'), () => ({ statusCode: 200, headers: { 'Content-Length': '2' }, body: 'hello' }));
    app.get('/long', context('long'), () => ({ statusCode: 200, headers: { 'content-length': '10' }, body: 'hello' }));
    app.get('/right', context('right'), () => ({ statusCode: 200, headers: { 'Content-Length': '5' }, body: 'hello' }));
    app.get('/bytes', context('bytes'), () => ({
      statusCode: 200,
      headers: { 'Content-Length': '4' },
      body: Buffer.from('déjà').subarray(0, 4),
    }));
    const port = await listen(app);
    try {
      for (const [
        path,
        declared,
      ] of [
        [
          '/short',
          2,
        ],
        [
          '/long',
          10,
        ],
      ] as const) {
        const r = await send(port, { path });
        assert.equal(r.status, 500, path);
        assert.deepEqual(r.json(), { message: 'Internal Server Error' });
        assert.equal(errors.pop()?.message, `The response sets Content-Length ${declared}, but its body has 5 bytes`);
      }
      const right = await send(port, { path: '/right' });
      assert.equal(right.status, 200);
      assert.equal(right.text, 'hello');
      assert.equal((await send(port, { path: '/bytes' })).status, 200);
      assert.deepEqual(errors, []);
    } finally {
      await close(app);
    }
  });

  it('never leaves bytes of one response to be read as the next one on a keep-alive connection', async () => {
    const app = new AladoServer(baseOptions('fix-content-length-2'));
    app.get('/short', context('short'), () => ({ statusCode: 200, headers: { 'Content-Length': '2' }, body: 'hello' }));
    const port = await listen(app);
    try {
      const wire = await exchange(port, 'GET /short HTTP/1.1\r\nHost: x\r\n\r\nGET /short HTTP/1.1\r\nHost: x\r\n\r\n');
      assert.doesNotMatch(wire, /\r\n\r\nhe(llo)?HTTP\/1\.1/, 'no body bytes before the next status line');
      assert.match(wire, /^HTTP\/1\.1 500 /);
    } finally {
      await close(app);
    }
  });

  it('is kept on HEAD and 304 responses, which carry the length of a body that is not sent', async () => {
    const app = new AladoServer(baseOptions('fix-content-length-3'));
    app.head('/file', context('file'), () => ({ statusCode: 200, headers: { 'Content-Length': '1234' } }));
    app.get('/cached', context('cached'), () => ({ statusCode: 304, headers: { 'Content-Length': '1234' } }));
    const port = await listen(app);
    try {
      const head = await send(port, { method: 'HEAD', path: '/file' });
      assert.equal(head.status, 200);
      assert.equal(head.headers['content-length'], '1234');
      assert.equal((await send(port, { path: '/cached' })).status, 304);
    } finally {
      await close(app);
    }
  });

  it('ends a stream body that is longer than declared instead of sending the rest', async () => {
    const errors: Error[] = [];
    const app = new AladoServer(
      baseOptions('fix-content-length-4', { logger: { log: () => undefined, error: (e: Error) => errors.push(e) } }),
    );
    app.get('/stream', context('stream'), () => ({
      statusCode: 200,
      headers: { 'Content-Length': '3' },
      body: Readable.from([
        Buffer.from('abc'),
        Buffer.from('def'),
      ]),
    }));
    const port = await listen(app);
    try {
      const wire = await exchange(port, 'GET /stream HTTP/1.1\r\nHost: x\r\n\r\n');
      assert.doesNotMatch(wire, /def/);
      await new Promise((resolve) => setTimeout(resolve, 50));
      assert.equal(errors.length, 1);
    } finally {
      await close(app);
    }
  });
});
