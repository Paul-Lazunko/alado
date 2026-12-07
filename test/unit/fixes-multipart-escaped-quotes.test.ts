import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parsePartHeaders } from '../../src/helpers/parser/body-parser';

describe('a multipart name or filename with an escaped quote', () => {
  it('is read whole, with the quote', () => {
    const headers = parsePartHeaders('Content-Disposition: form-data; name="say \\"hi\\""; filename="a \\"b\\".txt"');
    assert.equal(headers.name, 'say "hi"');
    assert.equal(headers.filename, 'a "b".txt');
  });

  it('keeps full Windows paths working: bare backslashes are not escapes', () => {
    assert.equal(
      parsePartHeaders('Content-Disposition: form-data; name="f"; filename="C:\\Users\\me\\cv.pdf"').filename,
      'cv.pdf',
    );
  });

  it('reads the parameter after a quoted one that holds an escaped quote', () => {
    const headers = parsePartHeaders('Content-Disposition: form-data; name="x\\"; filename=y"; filename="real.txt"');
    assert.equal(headers.name, 'x"; filename=y');
    assert.equal(headers.filename, 'real.txt');
  });
});
