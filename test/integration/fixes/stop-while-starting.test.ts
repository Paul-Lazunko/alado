import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { AladoServer } from '../../../src';
import { baseOptions } from '../../helpers/http';

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('stop() while start() is still binding', () => {
  it('stops the server once it listens, and only then calls back', async () => {
    const app = new AladoServer(baseOptions('fix-stop-while-starting-1', { host: 'localhost' }));
    const server = app.start();
    let stopped = false;
    await new Promise<void>((resolve) =>
      app.stop((error?: Error) => {
        assert.equal(error, undefined);
        stopped = true;
        resolve();
      }),
    );
    assert.equal(stopped, true);
    await pause(50);
    assert.equal(app.listening, false);
    assert.equal(server.listening, false);
  });

  it('calls back when binding fails instead of waiting for good', async () => {
    const blocker = net.createServer();
    await new Promise<void>((resolve) => blocker.listen(0, '127.0.0.1', resolve));
    const port = (blocker.address() as net.AddressInfo).port;
    try {
      const app = new AladoServer(baseOptions('fix-stop-while-starting-2', { port }));
      const startError = new Promise<Error | undefined>((resolve) => app.start(resolve));
      const stopped = await Promise.race([
        new Promise<string>((resolve) => app.stop(() => resolve('stopped'))),
        pause(2000).then(() => 'still waiting'),
      ]);
      assert.equal(stopped, 'stopped');
      assert.equal((await startError)?.message.includes('EADDRINUSE'), true);
      assert.equal(app.listening, false);
    } finally {
      blocker.close();
    }
  });
});
