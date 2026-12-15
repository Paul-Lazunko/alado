import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const users: Record<string, unknown> = { 'token-5': { id: 5 }, 'token-7': { id: 7 }, 'token-text': { id: '5' } };
const auth = {
  inputProperty: 'headers.authorization',
  outputProperty: 'auth.user',
  handler: async (token: string) => users[token],
  error: { statusCode: 401, message: 'Unauthorized' },
};
const number = {
  validation: { handler: validate.number().integer().build(), error: { statusCode: 400, message: 'id' } },
};
const context = (request: Record<string, unknown>, rule: Record<string, unknown>): any => ({
  title: 'route',
  options: { allowUnknownFields: false, isHidden: true },
  auth,
  accessControl: [{ statusCode: 403, message: 'Forbidden', ...rule }],
  request,
  response: { statusCode: 200, body: {} },
});
const ok = (request: any) => ({ statusCode: 200, body: { path: request.path, query: request.query } });

describe('compareWithProperty and a field its validator converts', () => {
  it('compares the value the handler gets: a number() path parameter matches a numeric id', async () => {
    const app = new AladoServer(baseOptions('fix-access-control-typed-compare-1'));
    app.get(
      '/users/:id',
      context({ path: { id: number } }, { inputProperty: 'path.id', compareWithProperty: 'auth.user.id' }),
      ok,
    );
    // the other way round, and a query value
    app.get(
      '/orders',
      context({ query: { owner: number } }, { inputProperty: 'auth.user.id', compareWithProperty: 'query.owner' }),
      ok,
    );
    // without a declared validator nothing is converted: text is compared with text
    app.get(
      '/raw/:id',
      {
        ...context({}, { inputProperty: 'path.id', compareWithProperty: 'auth.user.id' }),
        options: { allowUnknownFields: true, isHidden: true },
      },
      ok,
    );
    const port = await listen(app);
    const get = (path: string, token: string) => send(port, { path, headers: { Authorization: token } });
    try {
      const own = await get('/users/5', 'token-5');
      assert.equal(own.status, 200);
      assert.deepEqual(own.json().path, { id: 5 });
      assert.equal((await get('/users/5', 'token-7')).status, 403);
      assert.equal((await get('/users/5.0', 'token-5')).status, 200);
      assert.equal((await get('/users/abc', 'token-5')).status, 403);
      // an id kept as text still matches the text of the path, as before
      assert.equal((await get('/users/5', 'token-text')).status, 200);

      assert.equal((await get('/orders?owner=5', 'token-5')).status, 200);
      assert.equal((await get('/orders?owner=7', 'token-5')).status, 403);
      assert.equal((await get('/orders', 'token-5')).status, 403);

      assert.equal((await get('/raw/5', 'token-5')).status, 403);
      assert.equal((await get('/raw/5', 'token-text')).status, 200);
    } finally {
      await close(app);
    }
  });

  it('a rule that transforms its input is compared as the transform returned it', async () => {
    const app = new AladoServer(baseOptions('fix-access-control-typed-compare-2'));
    app.get(
      '/users/:id',
      context(
        { path: { id: number } },
        {
          inputProperty: 'path.id',
          transformInputProperty: (value: string) => `user-${value}`,
          compareWithProperty: 'auth.user.id',
        },
      ),
      ok,
    );
    const port = await listen(app);
    try {
      // "user-5" is not 5: the transform decides, the converted path value is not put in its place
      assert.equal((await send(port, { path: '/users/5', headers: { Authorization: 'token-5' } })).status, 403);
    } finally {
      await close(app);
    }
  });
});
