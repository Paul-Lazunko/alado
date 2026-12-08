import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RateLimiter } from '../../src/helpers';

describe('the clock of the rate limiter', () => {
  it('does not follow the system clock back: counts survive a clock step', () => {
    const limiter = new RateLimiter(2, 60_000);
    const realNow = Date.now;
    try {
      assert.equal(limiter.hit('client'), 0);
      assert.equal(limiter.hit('client'), 0);
      assert.ok(limiter.hit('client') > 0, 'over the limit');
      // NTP or an administrator sets the clock back an hour
      Date.now = () => realNow() - 3_600_000;
      assert.ok(limiter.hit('client') > 0, 'still over the limit after the clock step');
    } finally {
      Date.now = realNow;
    }
  });
});
