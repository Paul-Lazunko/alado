import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { xmlParser } from '../../src/helpers/parser/xml-parser';

describe('an empty XML element written as <b/>', () => {
  it('is the same value as <b></b>', () => {
    assert.deepEqual(xmlParser('<r><b/><c></c></r>'), xmlParser('<r><b></b><c/></r>'));
    assert.deepEqual(xmlParser('<r><b/><c></c></r>'), { r: { b: '', c: '', '@ns': null } });
    assert.deepEqual(xmlParser('<r/>'), { r: '' });
    assert.deepEqual(xmlParser('<r><item/><item>2</item></r>'), {
      r: {
        item: [
          '',
          '2',
        ],
        '@ns': null,
      },
    });
  });

  it('keeps its attributes and namespace when it has attributes, as an empty element with attributes does', () => {
    assert.deepEqual(xmlParser('<r><b id="1"/></r>').r, { b: { '@ns': null, '@attrs': { id: '1' } }, '@ns': null });
    assert.deepEqual(xmlParser('<r><b id="1"/></r>'), xmlParser('<r><b id="1"></b></r>'));
  });
});
