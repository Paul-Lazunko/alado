import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('number() and bigint() on a header field', () => {
  it('get the header value converted, as query and path values are', async () => {
    let rawHeader: unknown;
    const app = new AladoServer(baseOptions('fix-header-numbers-1'));
    app.get(
      '/items',
      {
        title: 'items',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          headers: {
            'x-page-size': {
              validation: {
                handler: validate.number().integer().max(100).build(),
                error: { statusCode: 400, message: 'page size' },
              },
            },
            'x-tenant': {
              validation: { handler: validate.bigint().build(), error: { statusCode: 400, message: 'tenant' } },
            },
          },
        },
        response: { statusCode: 200, body: {} },
      },
      (request: any) => {
        rawHeader = request.request.headers['x-page-size'];
        return {
          statusCode: 200,
          body: {
            size: request.headers['x-page-size'],
            sizeType: typeof request.headers['x-page-size'],
            tenant: String(request.headers['x-tenant']),
          },
        };
      },
    );
    const port = await listen(app);
    try {
      const r = await send(port, { path: '/items', headers: { 'X-Page-Size': '25', 'X-Tenant': '9007199254740993' } });
      assert.equal(r.status, 200);
      assert.deepEqual(r.json(), { size: 25, sizeType: 'number', tenant: '9007199254740993' });
      // Node's own request keeps the text it received
      assert.equal(rawHeader, '25');
      assert.equal((await send(port, { path: '/items', headers: { 'X-Page-Size': '500' } })).status, 400);
      assert.deepEqual((await send(port, { path: '/items', headers: { 'X-Page-Size': 'ten' } })).json(), {
        message: 'page size',
      });
    } finally {
      await close(app);
    }
  });
});
