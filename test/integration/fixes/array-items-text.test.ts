import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('items() of a repeated query key or form field', () => {
  it('are converted for number(), bigint() and boolean() items, as single values are', async () => {
    const list = (item: any, message: string) => ({
      validation: { handler: validate.array().items(item).build(), error: { statusCode: 400, message } },
    });
    const app = new AladoServer(baseOptions('fix-array-items-text-1'));
    app.post(
      '/search',
      {
        title: 'search',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          query: {
            ids: list(validate.number().integer().build(), 'ids'),
            flags: list(validate.boolean().build(), 'flags'),
          },
          body: { big: list(validate.bigint().build(), 'big') },
        },
        response: { statusCode: 200, body: {} },
      },
      (request: any) => ({
        statusCode: 200,
        body: {
          ids: request.query.ids,
          flags: request.query.flags,
          big: request.body.big.map(String),
          type: typeof request.body.big[0],
        },
      }),
    );
    const port = await listen(app);
    const post = (query: string, body: string) =>
      send(port, {
        method: 'POST',
        path: `/search?${query}`,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
    try {
      const r = await post('ids=1&ids=2&ids[]=30&flags=true&flags=false', 'big=9007199254740993&big=1');
      assert.equal(r.status, 200);
      assert.deepEqual(r.json(), {
        ids: [
          1,
          2,
          30,
        ],
        flags: [
          true,
          false,
        ],
        big: [
          '9007199254740993',
          '1',
        ],
        type: 'bigint',
      });
      assert.deepEqual((await post('ids=1&ids=x&flags=true&flags=true', 'big=1&big=2')).json(), { message: 'ids' });
      assert.deepEqual((await post('ids=1&ids=2&flags=yes&flags=true', 'big=1&big=2')).json(), { message: 'flags' });
    } finally {
      await close(app);
    }
  });
});
