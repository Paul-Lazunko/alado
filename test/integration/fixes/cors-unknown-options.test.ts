import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions } from '../../helpers/http';

describe('a name in cors that is not an option', () => {
  it('is refused at startup instead of leaving every origin allowed', () => {
    assert.throws(
      () =>
        new AladoServer(
          baseOptions('fix-cors-unknown-options-1', {
            cors: { enable: true, allowedOrigins: ['https://app.example.com'] },
          }),
        ),
      /AladoServerOptions\.cors\.allowedOrigins is not an option: use enable, allowedOrigin,/,
    );
    assert.throws(
      () => new AladoServer(baseOptions('fix-cors-unknown-options-2', { cors: { enable: false, credentials: true } })),
      /AladoServerOptions\.cors\.credentials is not an option/,
    );
  });

  it('every option is still taken', () => {
    assert.doesNotThrow(
      () =>
        new AladoServer(
          baseOptions('fix-cors-unknown-options-3', {
            cors: {
              enable: true,
              allowedOrigin: ['https://app.example.com'],
              allowedHeaders: ['Content-Type'],
              exposeHeaders: ['ETag'],
              allowedCredentials: true,
              maxAge: 600,
            },
          }),
        ),
    );
  });
});
