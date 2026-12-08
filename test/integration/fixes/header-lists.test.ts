import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, Response } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('a response header with several values', () => {
  it('is typed as a list and sent once per value (Set-Cookie)', async () => {
    // no cast: Response.headers takes a list
    const login = (): Response<{ ok: boolean }> => ({
      statusCode: 200,
      headers: {
        'Set-Cookie': [
          'session=abc; HttpOnly',
          'theme=dark',
        ],
        'Content-Type': 'application/json',
      },
      body: { ok: true },
    });
    for (const extra of [
      {},
      { headers: { 'X-Service': 'api' }, cors: { enable: true } },
    ]) {
      const app = new AladoServer(baseOptions('fix-header-lists-1', extra));
      app.post(
        '/login',
        {
          title: 'login',
          options: { allowUnknownFields: true, isHidden: true },
          request: {},
          response: { statusCode: 200, body: {} },
        },
        login,
      );
      const port = await listen(app);
      try {
        const r = await send(port, { method: 'POST', path: '/login', headers: { Origin: 'https://a.example.com' } });
        assert.equal(r.status, 200);
        assert.deepEqual(r.headers['set-cookie'], [
          'session=abc; HttpOnly',
          'theme=dark',
        ]);
        assert.deepEqual(r.json(), { ok: true });
      } finally {
        await close(app);
      }
    }
  });
});
