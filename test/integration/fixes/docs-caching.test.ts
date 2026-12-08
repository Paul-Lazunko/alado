import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const docs = { enable: true, route: '/docs', info: { title: 't', version: '1' } };

describe('Cache-Control of the docs', () => {
  it('lets browsers keep the Swagger UI files and revalidate the page and the document', async () => {
    const app = new AladoServer(baseOptions('fix-docs-caching-1', { openApiDoc: docs }));
    const port = await listen(app);
    try {
      for (const file of [
        'swagger-ui-bundle.js',
        'swagger-ui.css',
        'favicon-32x32.png',
        'index.css',
      ]) {
        assert.equal(
          (await send(port, { path: `/docs/${file}` })).headers['cache-control'],
          'public, max-age=86400',
          file,
        );
      }
      for (const path of [
        '/docs',
        '/docs/swagger-initializer.js',
        '/docs/swagger.json',
      ]) {
        assert.equal((await send(port, { path })).headers['cache-control'], 'no-cache', path);
      }
    } finally {
      await close(app);
    }
  });

  it('keeps a Cache-Control set in the server headers', async () => {
    const app = new AladoServer(
      baseOptions('fix-docs-caching-2', { openApiDoc: docs, headers: { 'cache-control': 'no-store' } }),
    );
    const port = await listen(app);
    try {
      for (const path of [
        '/docs/swagger-ui-bundle.js',
        '/docs',
        '/docs/swagger.json',
      ]) {
        assert.equal((await send(port, { path })).headers['cache-control'], 'no-store', path);
      }
    } finally {
      await close(app);
    }
  });
});
