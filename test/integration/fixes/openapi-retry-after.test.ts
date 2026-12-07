import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('the 429 response of the OpenAPI document', () => {
  it('declares the Retry-After header every 429 carries', async () => {
    const app = new AladoServer(
      baseOptions('fix-openapi-retry-after-1', {
        trustProxy: true,
        rateLimit: { requests: 1, windowMs: 60_000 },
        openApiDoc: { enable: true, route: '/docs', info: { title: 't', version: '1' } },
      }),
    );
    app.get(
      '/a',
      {
        title: 'a',
        options: { allowUnknownFields: false, openApiDoc: { operationId: 'a', description: 'a' } },
        request: {},
        response: { statusCode: 200, body: { ok: true } },
      },
      () => ({ statusCode: 200, body: { ok: true } }),
    );
    const port = await listen(app);
    try {
      const doc = (
        await send(port, { path: '/docs/swagger.json', headers: { 'X-Forwarded-For': '203.0.113.1' } })
      ).json();
      assert.deepEqual(doc.paths['/a'].get.responses['429'], { $ref: '#/components/responses/429' });
      assert.deepEqual(doc.components.responses['429'].headers, {
        'Retry-After': {
          description: 'Seconds to wait before the next request is let through',
          schema: { type: 'integer', minimum: 1 },
        },
      });
      await send(port, { path: '/a', headers: { 'X-Forwarded-For': '203.0.113.2' } });
      const refused = await send(port, { path: '/a', headers: { 'X-Forwarded-For': '203.0.113.2' } });
      assert.equal(refused.status, 429);
      assert.ok(Number(refused.headers['retry-after']) >= 1);
    } finally {
      await close(app);
    }
  });
});
