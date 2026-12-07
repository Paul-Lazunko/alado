import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('OPTIONS on a path with CORS enabled', () => {
  it('answers Allow with the methods of the path, with or without an Origin', async () => {
    const app = new AladoServer(baseOptions('fix-options-allow-1', { cors: { enable: true } }));
    const context = (title: string): any => ({
      title,
      options: { allowUnknownFields: true, isHidden: true },
      request: {},
      response: { statusCode: 200, body: {} },
    });
    app.get('/things', context('list'), () => ({ statusCode: 200, body: [] }));
    app.post('/things', context('create'), () => ({ statusCode: 201, body: {} }));
    app.delete('/things/:id', context('delete'), () => ({ statusCode: 204 }));
    const port = await listen(app);
    try {
      const plain = await send(port, { method: 'OPTIONS', path: '/things' });
      assert.equal(plain.status, 204);
      assert.deepEqual((plain.headers.allow as string).split(', ').sort(), [
        'GET',
        'HEAD',
        'OPTIONS',
        'POST',
      ]);
      const preflight = await send(port, {
        method: 'OPTIONS',
        path: '/things/7',
        headers: { Origin: 'https://app.example.com', 'Access-Control-Request-Method': 'DELETE' },
      });
      assert.equal(preflight.status, 204);
      assert.deepEqual((preflight.headers.allow as string).split(', ').sort(), [
        'DELETE',
        'OPTIONS',
      ]);
      assert.ok(preflight.headers['access-control-allow-methods']);
    } finally {
      await close(app);
    }
  });
});
