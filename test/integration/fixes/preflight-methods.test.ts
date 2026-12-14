import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context: any = {
  title: 'route',
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
};
const ok = () => ({ statusCode: 200, body: {} });
const preflight = (port: number, path: string, method: string) =>
  send(port, {
    method: 'OPTIONS',
    path,
    headers: { Origin: 'https://app.example.com', 'Access-Control-Request-Method': method },
  });
const methods = (value: unknown): string[] =>
  String(value)
    .split(',')
    .map((method: string) => method.trim())
    .sort();

describe('Access-Control-Allow-Methods of a preflight', () => {
  it('lists the methods of routes registered under another spelling (caseSensitiveRoutes: false)', async () => {
    const app = new AladoServer(
      baseOptions('fix-preflight-methods-1', { cors: { enable: true }, caseSensitiveRoutes: false }),
    );
    app.get('/Users', context, ok);
    app.put('/users', context, ok);
    app.delete('/USERS', context, ok);
    const port = await listen(app);
    try {
      for (const path of [
        '/users',
        '/Users',
      ]) {
        const r = await preflight(port, path, 'PUT');
        assert.equal(r.status, 204);
        assert.deepEqual(methods(r.headers['access-control-allow-methods']), [
          'DELETE',
          'GET',
          'OPTIONS',
          'PUT',
        ]);
      }
      assert.equal((await send(port, { method: 'PUT', path: '/users' })).status, 200);
    } finally {
      await close(app);
    }
  });

  it('lists the methods a parameter route serves on a path that also has a literal route', async () => {
    const app = new AladoServer(baseOptions('fix-preflight-methods-2', { cors: { enable: true } }));
    app.put('/users/:id', context, ok);
    app.get('/users/me', context, ok);
    const port = await listen(app);
    try {
      const me = await preflight(port, '/users/me', 'PUT');
      assert.deepEqual(methods(me.headers['access-control-allow-methods']), [
        'GET',
        'OPTIONS',
        'PUT',
      ]);
      // the request the browser then sends is answered
      assert.equal((await send(port, { method: 'PUT', path: '/users/me' })).status, 200);
      const other = await preflight(port, '/users/7', 'PUT');
      assert.deepEqual(methods(other.headers['access-control-allow-methods']), [
        'OPTIONS',
        'PUT',
      ]);
    } finally {
      await close(app);
    }
  });

  it('keeps the order of a single route and lists HEAD only where a HEAD route exists', async () => {
    const app = new AladoServer(baseOptions('fix-preflight-methods-3', { cors: { enable: true } }));
    app.get('/items', context, ok);
    app.post('/items', context, ok);
    app.get('/pages', context, ok);
    app.head('/pages', context, ok);
    const port = await listen(app);
    try {
      assert.equal(
        (await preflight(port, '/items', 'POST')).headers['access-control-allow-methods'],
        'OPTIONS, GET, POST',
      );
      assert.equal(
        (await preflight(port, '/pages', 'GET')).headers['access-control-allow-methods'],
        'OPTIONS, GET, HEAD',
      );
    } finally {
      await close(app);
    }
  });
});
