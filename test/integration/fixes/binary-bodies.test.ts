import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen } from '../../helpers/http';

const context = (title: string): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
});

function bytes(port: number, path: string): Promise<{ status: number; length: string | undefined; body: Buffer }> {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path, agent: false }, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () =>
          resolve({
            status: res.statusCode as number,
            length: res.headers['content-length'],
            body: Buffer.concat(chunks),
          }),
        );
      })
      .on('error', reject);
  });
}

describe('a body that is an ArrayBuffer or a view of one', () => {
  it('is sent as its bytes, with their length', async () => {
    const floats = new Float32Array([
      1.5,
      -2,
    ]);
    const buffer = new Uint8Array([
      1,
      2,
      3,
      4,
      5,
      6,
    ]).buffer;
    const app = new AladoServer(baseOptions('fix-binary-bodies-1'));
    app.get('/arraybuffer', context('arraybuffer'), () => ({
      statusCode: 200,
      headers: { 'Content-Type': 'application/octet-stream' },
      body: buffer,
    }));
    app.get('/floats', context('floats'), () => ({ statusCode: 200, body: floats }));
    app.get('/view', context('view'), () => ({ statusCode: 200, body: new DataView(buffer, 2, 3) }));
    app.get('/slice', context('slice'), () => ({ statusCode: 200, body: new Uint16Array(buffer, 2, 2) }));
    const port = await listen(app);
    try {
      const whole = await bytes(port, '/arraybuffer');
      assert.deepEqual(
        [...whole.body],
        [
          1,
          2,
          3,
          4,
          5,
          6,
        ],
      );
      assert.equal(whole.length, '6');
      const f = await bytes(port, '/floats');
      assert.deepEqual(f.body, Buffer.from(floats.buffer));
      assert.equal(f.length, '8');
      assert.deepEqual(
        [...(await bytes(port, '/view')).body],
        [
          3,
          4,
          5,
        ],
      );
      assert.deepEqual(
        [...(await bytes(port, '/slice')).body],
        [
          3,
          4,
          5,
          6,
        ],
      );
    } finally {
      await close(app);
    }
  });
});
