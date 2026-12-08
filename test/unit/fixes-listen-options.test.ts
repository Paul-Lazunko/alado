import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../src';

const options = (extra: Record<string, unknown>): any => ({
  appId: 'fix-listen-options',
  port: 0,
  logger: { log: () => undefined, error: () => undefined },
  ...extra,
});

describe('AladoServerOptions.host and backlog', () => {
  it('are refused at startup when listen() could not use them as meant', () => {
    for (const host of [
      123,
      '',
      '   ',
      null,
      {},
    ]) {
      assert.throws(
        () => new AladoServer(options({ host })),
        /^Error: AladoServerOptions\.host should be a non-empty string: an IP address or a host name$/,
        JSON.stringify(host),
      );
    }
    for (const backlog of [
      -5,
      1.5,
      '511',
      NaN,
      null,
    ]) {
      assert.throws(
        () => new AladoServer(options({ backlog })),
        /^Error: AladoServerOptions\.backlog should be a whole number from 0 \(0 for the default\)$/,
        String(backlog),
      );
    }
  });

  it('accept host names, addresses and whole backlogs', () => {
    for (const extra of [
      { host: 'localhost' },
      { host: '::' },
      { host: '127.0.0.1', backlog: 0 },
      { backlog: 511 },
      {},
    ]) {
      assert.doesNotThrow(() => new AladoServer(options(extra)), JSON.stringify(extra));
    }
  });
});
