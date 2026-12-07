import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const strategy = (inputProperty: string, statusCode: number, message: string, required?: boolean) => ({
  inputProperty,
  outputProperty: 'auth.user',
  handler: () => ({ id: 1 }),
  error: { statusCode, message },
  ...(required === undefined ? {} : { required }),
});

describe('the OpenAPI document of a route with authentication', () => {
  it('lists the error answer of every strategy that can refuse a request', async () => {
    const app = new AladoServer(
      baseOptions('fix-openapi-auth-errors-1', {
        openApiDoc: { enable: true, route: '/docs', info: { title: 't', version: '1' } },
      }),
    );
    const route = (
      operationId: string,
      auth: unknown,
      response: Record<string, unknown> = { statusCode: 200, body: { ok: true } },
    ): any => ({
      title: operationId,
      options: { allowUnknownFields: false, openApiDoc: { operationId, description: operationId } },
      request: {},
      response,
      auth,
    });
    const ok = () => ({ statusCode: 200, body: { ok: true } });
    app.get('/bearer', route('bearer', strategy('headers.authorization', 401, 'Unauthorized')), ok);
    app.get(
      '/either',
      route('either', [
        strategy('headers.authorization', 401, 'Bad token'),
        strategy('headers.x-api-key', 403, 'Bad key'),
      ]),
      ok,
    );
    app.get(
      '/both',
      route('both', [
        [
          strategy('headers.authorization', 401, 'Bad token'),
          strategy('headers.x-api-key', 401, 'Bad key'),
        ],
      ]),
      ok,
    );
    app.get('/optional', route('optional', strategy('headers.authorization', 401, 'Unauthorized', false)), ok);
    app.get(
      '/declared',
      route('declared', strategy('headers.authorization', 401, 'Unauthorized'), {
        statusCode: 401,
        description: 'Own text',
        body: { message: 'x' },
      }),
      ok,
    );
    const port = await listen(app);
    try {
      const { paths } = (await send(port, { path: '/docs/swagger.json' })).json();
      const error = (description: string) => ({
        description,
        content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
      });
      assert.deepEqual(paths['/bearer'].get.responses['401'], error('Unauthorized'));
      assert.deepEqual(Object.keys(paths['/bearer'].get.responses).sort(), [
        '200',
        '401',
      ]);
      assert.deepEqual(paths['/either'].get.responses['401'], error('Bad token'));
      assert.deepEqual(paths['/either'].get.responses['403'], error('Bad key'));
      assert.deepEqual(paths['/both'].get.responses['401'], error('Bad token; Bad key'));
      // a strategy that never refuses adds nothing
      assert.deepEqual(Object.keys(paths['/optional'].get.responses), ['200']);
      // a status the route documents itself keeps its own response
      assert.equal(paths['/declared'].get.responses['401'].description, 'Own text');
    } finally {
      await close(app);
    }
  });
});
