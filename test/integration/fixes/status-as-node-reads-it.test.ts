import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'net';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen } from '../../helpers/http';

const context: any = {
  title: 'status',
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
};

// the response head as it is on the wire: http.request would hide a Content-Length on a 204
function head(port: number, path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, '127.0.0.1');
    let text = '';
    socket.on('data', (chunk: Buffer) => {
      text += chunk.toString('latin1');
      if (text.includes('\r\n\r\n')) {
        socket.destroy();
        resolve(text.slice(0, text.indexOf('\r\n\r\n')));
      }
    });
    socket.on('error', reject);
    socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
  });
}

describe('a status the handler gives as a string or with a fraction', () => {
  it('is the status Node writes: 204 and 304 go out without a body, its type or its length', async () => {
    const app = new AladoServer(baseOptions('fix-status-as-node-reads-it-1'));
    app.get('/string', context, () => ({ statusCode: '204', body: { x: 1 } }) as any);
    app.get('/fraction', context, () => ({ statusCode: 204.5, body: 'hello' }));
    app.get('/not-modified', context, () => ({ statusCode: '304', body: { x: 1 } }) as any);
    app.get('/ok', context, () => ({ statusCode: '200', body: { x: 1 } }) as any);
    const port = await listen(app);
    try {
      for (const path of [
        '/string',
        '/fraction',
      ]) {
        const text = await head(port, path);
        assert.match(text, /^HTTP\/1\.1 204 /);
        assert.doesNotMatch(text, /content-length/i);
        assert.doesNotMatch(text, /^content-type:/im);
      }
      const notModified = await head(port, '/not-modified');
      assert.match(notModified, /^HTTP\/1\.1 304 /);
      assert.doesNotMatch(notModified, /content-length/i);
      const ok = await head(port, '/ok');
      assert.match(ok, /^HTTP\/1\.1 200 /);
      assert.match(ok, /Content-Length: 7/);
    } finally {
      await close(app);
    }
  });
});
