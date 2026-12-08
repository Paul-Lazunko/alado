import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../src';

const options = (extra: Record<string, unknown> = {}): any => ({
  appId: 'fix-body-size-whole',
  port: 0,
  logger: { log: () => undefined, error: () => undefined },
  ...extra,
});
const context = (maxBodySizeBytes: unknown): any => ({
  title: 't',
  options: { allowUnknownFields: true, isHidden: true, maxBodySizeBytes },
  request: {},
  response: { statusCode: 200, body: {} },
});

describe('maxBodySizeBytes that is not a whole number', () => {
  it('is refused for the server', () => {
    for (const limit of [
      1.5,
      1048576.5,
      0.1,
    ]) {
      assert.throws(
        () => new AladoServer(options({ maxBodySizeBytes: limit })),
        /^Error: AladoServerOptions\.maxBodySizeBytes should be a whole number of bytes$/,
      );
    }
    assert.doesNotThrow(() => new AladoServer(options({ maxBodySizeBytes: 0 })));
    assert.doesNotThrow(() => new AladoServer(options({ maxBodySizeBytes: 1024 })));
  });

  it('is refused for a route', () => {
    const app = new AladoServer(options());
    assert.throws(
      () => app.post('/a', context(1.5), () => ({ statusCode: 200 })),
      /^Error: Context\.options\.maxBodySizeBytes should be a whole number of bytes$/,
    );
    assert.doesNotThrow(() => app.post('/a', context(2048), () => ({ statusCode: 200 })));
  });
});
