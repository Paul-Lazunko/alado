import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen } from '../../helpers/http';

function rawResponse(port: number, path: string): Promise<string> {
  return new Promise((resolve) => {
    const socket = net.connect(port, '127.0.0.1');
    let received = '';
    socket.on('data', (chunk) => (received += chunk));
    socket.on('error', () => undefined);
    socket.write(`GET ${path} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`);
    socket.on('close', () => resolve(received));
  });
}

const contentTypes = (wire: string): string[] =>
  wire
    .split('\r\n\r\n')[0]
    .split('\r\n')
    .filter((line) => /^content-type:/i.test(line))
    .map((line) => line.slice(line.indexOf(':') + 1).trim());

describe('a Content-Type in AladoServerOptions.headers', () => {
  const context = (title: string): any => ({
    title,
    options: { allowUnknownFields: false, isHidden: true },
    request: {},
    response: { statusCode: 200, body: {} },
  });

  it('never goes out next to the JSON Content-Type of an object body, in any letter case', async () => {
    for (const name of [
      'content-type',
      'CONTENT-TYPE',
      'Content-Type',
    ]) {
      const app = new AladoServer(baseOptions('fix-server-content-type-1', { headers: { [name]: 'text/plain' } }));
      app.get('/object', context('object'), () => ({ statusCode: 200, body: { ok: true } }));
      app.get('/text', context('text'), () => ({ statusCode: 200, body: 'plain' }));
      const port = await listen(app);
      try {
        assert.deepEqual(contentTypes(await rawResponse(port, '/object')), ['application/json'], name);
        assert.deepEqual(contentTypes(await rawResponse(port, '/nowhere')), ['application/json'], `${name} 404`);
        // a text body keeps the server's type
        assert.deepEqual(contentTypes(await rawResponse(port, '/text')), ['text/plain'], `${name} text`);
      } finally {
        await close(app);
      }
    }
  });
});
