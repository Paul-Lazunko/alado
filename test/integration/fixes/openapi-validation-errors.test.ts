import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('the OpenAPI document of a route with validated fields', () => {
  it('lists the error answers of its fields and files, one response per status', async () => {
    const field = (statusCode: number, message: string, required: boolean = false) => ({
      validation: { required, handler: validate.string().build(), error: { statusCode, message } },
    });
    const app = new AladoServer(
      baseOptions('fix-openapi-validation-errors-1', {
        openApiDoc: { enable: true, route: '/docs', info: { title: 't', version: '1' } },
      }),
    );
    app.post(
      '/uploads/:folder',
      {
        title: 'upload',
        options: { allowUnknownFields: false, openApiDoc: { operationId: 'upload', description: 'upload' } },
        request: {
          path: { folder: field(400, 'Invalid folder', true) },
          query: { tag: field(422, 'Invalid tag') },
          headers: { 'x-trace': field(400, 'Invalid trace id') },
          files: {
            file: {
              required: true,
              mimetypes: ['image/png'],
              maxSize: 1000,
              requiredError: { statusCode: 400, message: 'A file is required' },
              maxSizeError: { statusCode: 413, message: 'File too large' },
              mimetypeError: { statusCode: 415, message: 'PNG only' },
            },
          },
        },
        response: { statusCode: 201, body: { id: 'x' } },
      } as any,
      () => ({ statusCode: 201, body: { id: 'x' } }),
    );
    app.get(
      '/plain',
      {
        title: 'plain',
        options: { allowUnknownFields: false, openApiDoc: { operationId: 'plain', description: 'plain' } },
        request: {},
        response: { statusCode: 200, body: { ok: true } },
      },
      () => ({ statusCode: 200, body: { ok: true } }),
    );
    const port = await listen(app);
    try {
      const { paths } = (await send(port, { path: '/docs/swagger.json' })).json();
      const responses = paths['/uploads/{folder}'].post.responses;
      assert.deepEqual(Object.keys(responses).sort(), [
        '201',
        '400',
        '413',
        '415',
        '422',
      ]);
      assert.equal(responses['400'].description, 'Invalid trace id; Invalid folder; A file is required');
      assert.equal(responses['413'].description, 'File too large');
      assert.equal(responses['415'].description, 'PNG only');
      assert.equal(responses['422'].description, 'Invalid tag');
      assert.deepEqual(responses['422'].content, {
        'application/json': { schema: { $ref: '#/components/schemas/Error' } },
      });
      assert.deepEqual(Object.keys(paths['/plain'].get.responses), ['200']);
    } finally {
      await close(app);
    }
  });
});
