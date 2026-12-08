import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('stop() called again while the server is stopping', () => {
  it('calls back once the requests that were running are answered, as the first call does', async () => {
    const app = new AladoServer(baseOptions('fix-stop-twice-1'));
    app.get(
      '/slow',
      {
        title: 'slow',
        options: { allowUnknownFields: false, isHidden: true },
        request: {},
        response: { statusCode: 200, body: {} },
      },
      async () => {
        await pause(300);
        return { statusCode: 200, body: {} };
      },
    );
    const port = await listen(app);
    const pending = send(port, { path: '/slow' });
    await pause(50);
    const started = Date.now();
    const after: Record<string, number> = {};
    const first = new Promise<void>((resolve) =>
      app.stop(() => {
        after.first = Date.now() - started;
        resolve();
      }),
    );
    const second = new Promise<void>((resolve) =>
      app.stop(() => {
        after.second = Date.now() - started;
        resolve();
      }),
    );
    await Promise.all([
      first,
      second,
    ]);
    assert.equal((await pending).status, 200);
    // the handler still had about 250 ms to run: neither call may come back before it answered
    assert.ok(after.second >= 200, `second stop() called back after ${after.second} ms`);
    assert.ok(Math.abs(after.second - after.first) < 50, `first ${after.first} ms, second ${after.second} ms`);
    // stopped: a third call is answered at once
    await close(app);
  });

  it('can start and stop again afterwards', async () => {
    const app = new AladoServer(baseOptions('fix-stop-twice-2'));
    await listen(app);
    await Promise.all([
      close(app),
      close(app),
    ]);
    await listen(app);
    assert.equal(app.listening, true);
    await close(app);
    assert.equal(app.listening, false);
  });
});
