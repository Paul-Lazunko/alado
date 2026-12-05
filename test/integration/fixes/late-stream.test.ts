import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createReadStream, ReadStream } from 'node:fs';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('a stream body returned after handlerTimeoutMs', () => {
  it('is closed, so its file does not stay open', async () => {
    let stream: ReadStream | undefined;
    const app = new AladoServer(baseOptions('fix-late-stream-1', { handlerTimeoutMs: 50 }));
    app.get(
      '/report',
      {
        title: 'report',
        options: { allowUnknownFields: false, isHidden: true },
        request: {},
        response: { statusCode: 200, body: {} },
      },
      async () => {
        await pause(250);
        stream = createReadStream(__filename);
        return { statusCode: 200, body: stream as any };
      },
    );
    const port = await listen(app);
    try {
      assert.equal((await send(port, { path: '/report' })).status, 503);
      await pause(400);
      assert.ok(stream, 'the handler finished');
      assert.equal(stream.destroyed, true);
      await new Promise<void>((resolve) =>
        (stream as ReadStream).closed ? resolve() : (stream as ReadStream).once('close', () => resolve()),
      );
      assert.equal(stream.closed, true);
    } finally {
      await close(app);
    }
  });
});
