import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { xmlParser } from '../../src/helpers/parser/xml-parser';

describe('XML processing instructions', () => {
  it('are skipped inside elements, as XML allows', () => {
    assert.deepEqual(xmlParser('<order><?app-hint fast?><id>7</id><note>a<?pi x?>b</note></order>'), {
      order: { id: '7', note: 'ab', '@ns': null },
    });
  });

  it('are skipped before and after the root element, whatever their target', () => {
    assert.deepEqual(
      xmlParser('<?xml version="1.0"?>\n<?xml-stylesheet href="a.xsl"?><?php echo 1 ?><r>1</r><?trailer x?>'),
      { r: '1' },
    );
  });

  it('must be closed', () => {
    assert.throws(
      () => xmlParser('<r><?pi unclosed</r>'),
      /^Error: Unterminated processing instruction at position 3$/,
    );
  });
});
