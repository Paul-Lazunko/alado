import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const cors = (extra: Record<string, unknown>) => ({ cors: { enable: true, ...extra } });

describe('cors.allowedHeaders and cors.exposeHeaders', () => {
  it('refuse an entry that is not a header name at startup', () => {
    for (const key of [
      'allowedHeaders',
      'exposeHeaders',
    ]) {
      for (const bad of [
        'X-A\r\nX-Injected: 1',
        'X Token',
        '',
        'X-A, X-B',
      ]) {
        assert.throws(
          () => new AladoServer(baseOptions(`fix-cors-header-names-${key}`, cors({ [key]: [bad] }))),
          new RegExp(`AladoServerOptions\\.cors\\.${key}: .* is not a header name`),
        );
      }
    }
  });

  it('take header names and "*", and the API answers', async () => {
    const app = new AladoServer(
      baseOptions(
        'fix-cors-header-names-ok',
        cors({
          allowedHeaders: [
            'X-Api-Key',
            '*',
          ],
          exposeHeaders: ['ETag'],
        }),
      ),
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
      const r = await send(port, { path: '/a', headers: { Origin: 'https://app.example.com' } });
      assert.equal(r.status, 200);
      assert.equal(r.headers['access-control-allow-headers'], 'X-Api-Key, *');
      assert.equal(r.headers['access-control-expose-headers'], 'ETag');
    } finally {
      await close(app);
    }
  });
});
