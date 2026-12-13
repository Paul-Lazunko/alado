import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions } from '../../helpers/http';

describe('securityHeaders', () => {
  it('refuses the headers that frame a message, as `headers` does', () => {
    for (const name of [
      'Content-Length',
      'content-length',
      'Transfer-Encoding',
      'Connection',
      'keep-alive',
      'Upgrade',
      'TE',
      'Trailer',
    ]) {
      assert.throws(
        () =>
          new AladoServer(baseOptions(`fix-security-headers-framing-${name}`, { securityHeaders: { [name]: '3' } })),
        new RegExp(`securityHeaders\\["${name}"\\]: this header describes one message`),
      );
      // false only leaves a header of the preset out: there is none of that name, so nothing is sent
      assert.throws(
        () =>
          new AladoServer(
            baseOptions(`fix-security-headers-framing-off-${name}`, { securityHeaders: { [name]: false } }),
          ),
        /this header describes one message/,
      );
    }
  });

  it('still takes other headers', () => {
    assert.doesNotThrow(
      () =>
        new AladoServer(
          baseOptions('fix-security-headers-framing-ok', {
            securityHeaders: { 'X-Frame-Options': false, 'Cross-Origin-Resource-Policy': 'same-origin' },
          }),
        ),
    );
  });
});
