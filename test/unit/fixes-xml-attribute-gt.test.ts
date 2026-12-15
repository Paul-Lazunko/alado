import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { xmlParser } from '../../src/helpers/parser/xml-parser';

describe('xmlParser: ">" inside an attribute value', () => {
  it('does not end the tag', () => {
    assert.deepEqual(xmlParser('<a b="1>2">t</a>'), { a: { '@ns': null, '@attrs': { b: '1>2' }, '#text': 't' } });
    assert.deepEqual(xmlParser('<a b=\'x>y\' c="/>"/>'), { a: { '@ns': null, '@attrs': { b: 'x>y', c: '/>' } } });
    assert.deepEqual(xmlParser('<r><rule when="a > b" then="c">ok</rule><n>1</n></r>'), {
      r: { rule: { '@ns': null, '@attrs': { when: 'a > b', then: 'c' }, '#text': 'ok' }, n: '1', '@ns': null },
    });
  });

  it('tags without such a value are read as before', () => {
    assert.deepEqual(xmlParser('<a b="1" c=\'2\'>t</a>'), {
      a: { '@ns': null, '@attrs': { b: '1', c: '2' }, '#text': 't' },
    });
    assert.deepEqual(xmlParser('<a   />'), { a: '' });
    assert.throws(() => xmlParser('<a b="1'), /Malformed XML/);
  });

  it('stays linear on a tag that never closes', () => {
    for (const body of [
      `<a ${'"'.repeat(200_000)}`,
      `<a ${'b="1" '.repeat(50_000)}`,
      `<a ${"'x".repeat(100_000)}`,
    ]) {
      const started: number = performance.now();
      assert.throws(() => xmlParser(body), /Malformed XML/);
      assert.ok(performance.now() - started < 500, `took ${performance.now() - started} ms`);
    }
  });
});
