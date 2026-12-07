import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('operationIds of the OpenAPI document', () => {
  it('stay unique: a repeated one gets a suffix', async () => {
    const app = new AladoServer(
      baseOptions('fix-openapi-operation-ids-1', {
        openApiDoc: { enable: true, route: '/docs', info: { title: 't', version: '1' } },
      }),
    );
    const route = (operationId: string): any => ({
      title: operationId,
      options: { allowUnknownFields: true, openApiDoc: { operationId, description: operationId } },
      request: {},
      response: { statusCode: 200, body: { ok: true } },
    });
    const ok = () => ({ statusCode: 200, body: { ok: true } });
    app.get('/users', route('list'), ok);
    app.get('/orders', route('list'), ok);
    app.get('/invoices', route('list'), ok);
    app.post('/users', route('create'), ok);
    const port = await listen(app);
    try {
      const { paths } = (await send(port, { path: '/docs/swagger.json' })).json();
      assert.equal(paths['/users'].get.operationId, 'list');
      assert.equal(paths['/orders'].get.operationId, 'list_2');
      assert.equal(paths['/invoices'].get.operationId, 'list_3');
      assert.equal(paths['/users'].post.operationId, 'create');
      const ids = Object.values(paths).flatMap((item: any) =>
        Object.values(item).map((operation: any) => operation.operationId),
      );
      assert.equal(new Set(ids).size, ids.length);
    } finally {
      await close(app);
    }
  });
});
