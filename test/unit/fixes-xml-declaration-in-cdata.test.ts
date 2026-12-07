import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { xmlParser } from '../../src/helpers/parser/xml-parser';

describe('an XML declaration in the text of a CDATA section', () => {
  it('is data, kept as it was sent', () => {
    assert.deepEqual(xmlParser('<r><![CDATA[a<?xml version="1.0"?>b]]></r>'), { r: 'a<?xml version="1.0"?>b' });
    assert.deepEqual(
      xmlParser(
        '<?xml version="1.0" encoding="UTF-8"?><envelope><payload><![CDATA[<?xml version="1.0"?><inner/>]]></payload></envelope>',
      ),
      { envelope: { payload: '<?xml version="1.0"?><inner/>', '@ns': null } },
    );
  });

  it('is still skipped at the start of the document', () => {
    assert.deepEqual(xmlParser('<?xml version="1.0"?><r>1</r>'), { r: '1' });
    assert.deepEqual(xmlParser('  <?xml version="1.0"?>\n<r>1</r>'), { r: '1' });
  });
});
