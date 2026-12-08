import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, AladoServerOptions, initializeApplication } from '../../../src';

describe('initializeApplication called again for the same appId', () => {
  it('reports serverOptions it ignores, and still returns the first server', () => {
    const lines: string[] = [];
    const logger = { log: (line: string) => void lines.push(line), error: () => undefined };
    const options = (extra: Partial<AladoServerOptions> = {}): AladoServerOptions => ({
      appId: 'fix-initialize-again-1',
      port: 0,
      host: '127.0.0.1',
      logger,
      ...extra,
    });
    const first: AladoServer = initializeApplication({ serverOptions: options(), controllers: [] });
    assert.equal(initializeApplication({ serverOptions: options({ port: 4999 }), controllers: [] }), first);
    assert.equal(lines.length, 1);
    assert.match(
      lines[0],
      /^alado: initializeApplication was called again for appId "fix-initialize-again-1" with other serverOptions; .* Give another application its own appId/,
    );
    initializeApplication({ serverOptions: options({ cors: { enable: true } }), controllers: [] });
    assert.equal(lines.length, 2);
  });

  it('stays quiet for the same options: the same object or an equal one', () => {
    const lines: string[] = [];
    const logger = { log: (line: string) => void lines.push(line), error: () => undefined };
    const serverOptions: AladoServerOptions = {
      appId: 'fix-initialize-again-2',
      port: 0,
      host: '127.0.0.1',
      logger,
      openApiDoc: { enable: true, route: 'docs/', info: { title: 't' } as any },
    };
    const first = initializeApplication({ serverOptions, controllers: [] });
    assert.equal(initializeApplication({ serverOptions, controllers: [] }), first);
    assert.equal(
      initializeApplication({
        serverOptions: { ...serverOptions, openApiDoc: { enable: true, route: 'docs/', info: { title: 't' } as any } },
        controllers: [],
      }),
      first,
    );
    assert.deepEqual(lines, []);
  });
});
