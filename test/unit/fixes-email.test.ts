import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src';

describe('email()', () => {
  const email = validate.string().email().buildSync();

  it('refuses control characters and the characters reserved outside quotes', () => {
    for (const address of [
      'a\u0000b@example.com',
      'a\u001bb@example.com',
      'a\u007fb@example.com',
      '"<script>"@example.com',
      'a<b>@example.com',
      'a(b)@example.com',
      'a[b]@example.com',
      'a:b@example.com',
      'a;b@example.com',
      'a,b@example.com',
      'a\\b@example.com',
      'user@exa<mple.com',
    ]) {
      assert.equal(email(address), false, JSON.stringify(address));
    }
  });

  it('refuses a local part with an empty atom or longer than 64 characters', () => {
    assert.equal(email('.user@example.com'), false);
    assert.equal(email('user.@example.com'), false);
    assert.equal(email('first..last@example.com'), false);
    assert.equal(email(`${'x'.repeat(65)}@example.com`), false);
    assert.equal(email(`${'x'.repeat(64)}@example.com`), true);
  });

  it('keeps accepting ordinary addresses', () => {
    for (const address of [
      'user@example.com',
      'first.last+tag@mail.example.co.uk',
      "o'brien@example.ie",
      'user_name-1@sub-domain.example.org',
      'josé@example.com',
    ]) {
      assert.equal(email(address), true, address);
    }
  });
});
