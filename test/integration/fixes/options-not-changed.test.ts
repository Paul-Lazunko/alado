import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, AladoServerOptions } from '../../../src';
import { close, listen, send, silentLogger } from '../../helpers/http';

describe('new AladoServer(options)', () => {
  it('leaves the options object it was given as it was', () => {
    const options: AladoServerOptions = {
      appId: 'fix-options-not-changed-1',
      port: 0,
      host: '127.0.0.1',
      logger: silentLogger,
      openApiDoc: { enable: true, route: 'docs//', info: { title: 't' } as any },
    };
    const before = structuredClone({ ...options, logger: undefined });
    new AladoServer(options);
    assert.deepEqual({ ...options, logger: undefined }, before);
    assert.equal('cors' in options, false);
    assert.equal(options.openApiDoc?.route, 'docs//');
  });

  it('still applies the defaults and the normalised docs route to the server it creates', async () => {
    const options: AladoServerOptions = {
      appId: 'fix-options-not-changed-2',
      port: 0,
      host: '127.0.0.1',
      logger: silentLogger,
      openApiDoc: { enable: true, route: 'docs//', info: { title: 't', version: '1' } as any },
    };
    const app = new AladoServer(options);
    // the same object again, for a second server
    const second = new AladoServer({ ...options, appId: 'fix-options-not-changed-3' });
    const port = await listen(app);
    const secondPort = await listen(second);
    try {
      assert.equal((await send(port, { path: '/docs/swagger.json' })).status, 200);
      assert.equal((await send(secondPort, { path: '/docs/swagger.json' })).status, 200);
    } finally {
      await close(app);
      await close(second);
    }
  });
});
