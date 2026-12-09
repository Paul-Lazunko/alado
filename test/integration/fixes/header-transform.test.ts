import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('a transform on a header field', () => {
  it('changes the request headers the handler gets, not the raw request', async () => {
    const seen: Record<string, unknown> = {};
    const app = new AladoServer(
      baseOptions('fix-header-transform-1', {
        hooks: {
          onFinished: (request: any) => {
            seen.atFinish = request.request.headers['x-tag'];
          },
        },
      }),
    );
    app.get(
      '/tags',
      {
        title: 'tags',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          headers: {
            'x-tag': {
              validation: { handler: validate.string().build(), error: { statusCode: 400, message: 'tag' } },
              transform: (tag: string) => tag.trim().toUpperCase(),
            },
            'x-region': {
              validation: { handler: validate.string().build(), error: { statusCode: 400, message: 'region' } },
              transform: async (region: string) => region.toLowerCase(),
            },
          },
        },
        response: { statusCode: 200, body: {} },
      },
      (request: any) => {
        seen.raw = request.request.headers['x-tag'];
        seen.rawRegion = request.request.headers['x-region'];
        return { statusCode: 200, body: { tag: request.headers['x-tag'], region: request.headers['x-region'] } };
      },
    );
    const port = await listen(app);
    try {
      const r = await send(port, { path: '/tags', headers: { 'X-Tag': 'new', 'X-Region': 'EU' } });
      assert.deepEqual(r.json(), { tag: 'NEW', region: 'eu' });
      await new Promise((resolve) => setTimeout(resolve, 30));
      assert.deepEqual(seen, { raw: 'new', rawRegion: 'EU', atFinish: 'new' });
    } finally {
      await close(app);
    }
  });
});
