import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, validate } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe("a strict shape() and the XML parser's keys (@ns, @attrs)", () => {
  it('lets them through on XML elements only: a JSON body cannot use them to carry unknown data', async () => {
    const app = new AladoServer(baseOptions('fix-shape-parser-keys-1'));
    app.post(
      '/users',
      {
        title: 'users',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          body: {
            user: {
              validation: {
                handler: validate
                  .object()
                  .shape({
                    name: validate.string().required().buildSync(),
                    address: validate.object().shape({ city: validate.string().buildSync() }).buildSync(),
                  })
                  .build(),
                error: { statusCode: 400, message: 'user' },
              },
            },
          },
        },
        response: { statusCode: 200, body: {} },
      },
      (request: any) => ({ statusCode: 200, body: request.body }),
    );
    const port = await listen(app);
    const post = (contentType: string, body: string) =>
      send(port, { method: 'POST', path: '/users', headers: { 'Content-Type': contentType }, body });
    try {
      const xml = await post(
        'application/xml',
        '<user xmlns="urn:users" id="7"><name>Ann</name><address kind="home"><city>Kyiv</city></address></user>',
      );
      assert.equal(xml.status, 200);
      assert.equal(xml.json().user['@attrs'].id, '7');

      assert.equal((await post('application/json', '{"user":{"name":"Ann","address":{"city":"Kyiv"}}}')).status, 200);
      for (const body of [
        '{"user":{"name":"Ann","@attrs":{"isAdmin":true}}}',
        '{"user":{"name":"Ann","@ns":"urn:admin"}}',
        '{"user":{"name":"Ann","address":{"city":"Kyiv","@attrs":{"verified":true}}}}',
      ]) {
        const r = await post('application/json', body);
        assert.equal(r.status, 400, body);
        assert.deepEqual(r.json(), { message: 'user' });
      }
      // a urlencoded field holds text, never an element
      assert.equal((await post('application/x-www-form-urlencoded', 'user=x')).status, 400);
    } finally {
      await close(app);
    }
  });
});
