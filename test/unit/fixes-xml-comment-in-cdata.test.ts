import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { xmlParser } from '../../src/helpers/parser/xml-parser';

describe('a comment marker inside a CDATA section', () => {
  it('is data, kept as it was sent', () => {
    assert.deepEqual(xmlParser('<r><![CDATA[a<!-- b -->c]]></r>'), { r: 'a<!-- b -->c' });
    assert.deepEqual(xmlParser('<page><html><![CDATA[<p>1</p><!-- footer --><p>2</p>]]></html></page>'), {
      page: { html: '<p>1</p><!-- footer --><p>2</p>', '@ns': null },
    });
  });

  it('leaves comments outside CDATA skipped, before, inside and after the root', () => {
    assert.deepEqual(xmlParser('<!-- head --><r><!-- in -->1<!-- in --></r><!-- tail -->'), { r: '1' });
  });

  it('refuses a comment left open, naming its position', () => {
    assert.throws(() => xmlParser('<r>1<!-- open</r>'), /^Error: Unterminated comment at position 4$/);
  });
});
