import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('AladoServerOptions.headers with a header that frames the message', () => {
  it('is refused at startup, in any letter case', () => {
    for (const name of [
      'content-length',
      'Content-Length',
      'Transfer-Encoding',
      'connection',
      'Keep-Alive',
      'Upgrade',
      'TE',
      'Trailer',
    ]) {
      assert.throws(
        () => new AladoServer(baseOptions('fix-framing-headers-1', { headers: { [name]: '5' } })),
        new RegExp(`^Error: AladoServerOptions\\.headers\\["${name}"\\]: this header describes one message`),
        name,
      );
    }
  });

  it('leaves other headers as they were', async () => {
    const app = new AladoServer(
      baseOptions('fix-framing-headers-2', { headers: { 'X-Service': 'api', 'Cache-Control': 'no-store' } }),
    );
    app.get(
      '/a',
      {
        title: 'a',
        options: { allowUnknownFields: false, isHidden: true },
        request: {},
        response: { statusCode: 200, body: {} },
      },
      () => ({ statusCode: 200, body: { ok: true } }),
    );
    const port = await listen(app);
    try {
      const r = await send(port, { path: '/a' });
      assert.equal(r.headers['x-service'], 'api');
      assert.equal(r.headers['cache-control'], 'no-store');
      assert.equal(r.headers['content-length'], '11');
    } finally {
      await close(app);
    }
  });
});
