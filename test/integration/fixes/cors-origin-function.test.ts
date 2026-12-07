import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('a cors.allowedOrigin function returning a malformed origin', () => {
  it('has that origin reported once, and the well-formed ones still allowed', async () => {
    const errors: string[] = [];
    const app = new AladoServer(
      baseOptions('fix-cors-origin-function-1', {
        cors: {
          enable: true,
          allowedOrigin: () => [
            'https://partner.example.com/',
            'https://App.Example.com',
            'https://ok.example.com',
          ],
        },
        logger: { log: () => undefined, error: (e: Error) => errors.push(e.message) },
      }),
    );
    app.get(
      '/a',
      {
        title: 'a',
        options: { allowUnknownFields: false, isHidden: true },
        request: {},
        response: { statusCode: 200, body: {} },
      },
      () => ({ statusCode: 200, body: {} }),
    );
    const port = await listen(app);
    try {
      for (let i = 0; i < 3; i++) {
        const ok = await send(port, { path: '/a', headers: { Origin: 'https://ok.example.com' } });
        assert.equal(ok.headers['access-control-allow-origin'], 'https://ok.example.com');
        const partner = await send(port, { path: '/a', headers: { Origin: 'https://partner.example.com' } });
        assert.equal(partner.headers['access-control-allow-origin'], undefined);
      }
      assert.equal(errors.length, 2, 'each malformed origin once');
      assert.match(
        errors[0],
        /^AladoServerOptions\.cors\.allowedOrigin\(\) "https:\/\/partner\.example\.com\/" is not an origin: .*\("https:\/\/partner\.example\.com"\)$/,
      );
      assert.match(errors[1], /"https:\/\/App\.Example\.com" is not an origin/);
    } finally {
      await close(app);
    }
  });
});
