import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

describe('the files served under the docs route', () => {
  it('are the ones the docs page loads, and the OAuth2 redirect page', async () => {
    const app = new AladoServer(
      baseOptions('fix-docs-files-1', {
        openApiDoc: { enable: true, route: '/docs', info: { title: 't', version: '1' } },
      }),
    );
    const port = await listen(app);
    try {
      const page = (await send(port, { path: '/docs' })).text;
      const loaded = [...page.matchAll(/(?:href|src)="\.?\/?([^"/]+)"/g)].map((match) => match[1]);
      assert.ok(loaded.length >= 6);
      for (const file of [
        ...loaded,
        'oauth2-redirect.html',
        'oauth2-redirect.js',
      ]) {
        assert.equal((await send(port, { path: `/docs/${file}` })).status, 200, file);
      }
      for (const file of [
        'swagger-ui.js.map',
        'swagger-ui-bundle.js.map',
        'swagger-ui-es-bundle.js',
        'swagger-ui.js',
        'index.js',
        'absolute-path.js',
      ]) {
        assert.equal((await send(port, { path: `/docs/${file}` })).status, 404, file);
      }
    } finally {
      await close(app);
    }
  });

  it('leave the other names under the docs route free for API routes', async () => {
    const app = new AladoServer(
      baseOptions('fix-docs-files-2', {
        openApiDoc: { enable: true, route: '/docs', info: { title: 't', version: '1' } },
      }),
    );
    assert.doesNotThrow(() =>
      app.get(
        '/docs/index.js',
        {
          title: 'x',
          options: { allowUnknownFields: false, isHidden: true },
          request: {},
          response: { statusCode: 200, body: {} },
        },
        () => ({ statusCode: 200, body: { api: true } }),
      ),
    );
    const port = await listen(app);
    try {
      assert.deepEqual((await send(port, { path: '/docs/index.js' })).json(), { api: true });
    } finally {
      await close(app);
    }
  });
});
