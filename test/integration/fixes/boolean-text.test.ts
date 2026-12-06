import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('boolean() on a query, path, header or form field', () => {
  it('gets "true" and "false" converted; any other text still fails', async () => {
    const flag = (message: string) => ({
      validation: { handler: validate.boolean().build(), error: { statusCode: 400, message } },
    });
    const app = new AladoServer(baseOptions('fix-boolean-text-1'));
    app.post(
      '/items/:archived',
      {
        title: 'items',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          query: { active: flag('active') },
          path: { archived: flag('archived') },
          headers: { 'x-dry-run': flag('dry run') },
          body: { notify: flag('notify') },
        },
        response: { statusCode: 200, body: {} },
      },
      (request: any) => ({
        statusCode: 200,
        body: {
          active: request.query.active,
          archived: request.path.archived,
          dryRun: request.headers['x-dry-run'],
          notify: request.body.notify,
        },
      }),
    );
    const port = await listen(app);
    const form = (
      body: string,
      path: string = '/items/false?active=true',
      headers: Record<string, string> = { 'X-Dry-Run': 'true' },
    ) =>
      send(port, {
        method: 'POST',
        path,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
        body,
      });
    try {
      const r = await form('notify=false');
      assert.equal(r.status, 200);
      assert.deepEqual(r.json(), { active: true, archived: false, dryRun: true, notify: false });
      assert.deepEqual((await form('notify=yes')).json(), { message: 'notify' });
      assert.deepEqual((await form('notify=true', '/items/false?active=1')).json(), { message: 'active' });
      assert.deepEqual((await form('notify=true', '/items/TRUE?active=true')).json(), { message: 'archived' });
      // a JSON body is typed already: "true" stays a string there
      const json = await send(port, {
        method: 'POST',
        path: '/items/false?active=true',
        headers: { 'Content-Type': 'application/json', 'X-Dry-Run': 'false' },
        body: '{"notify":"true"}',
      });
      assert.deepEqual(json.json(), { message: 'notify' });
    } finally {
      await close(app);
    }
  });
});
