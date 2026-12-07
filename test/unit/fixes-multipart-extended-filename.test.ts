import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parsePartHeaders } from '../../src/helpers/parser/body-parser';

const disposition = (value: string) => `Content-Disposition: form-data; ${value}\r\nContent-Type: application/pdf`;

describe('a multipart part with filename*=', () => {
  it('is a file part named by the decoded value, alone or next to filename=', () => {
    assert.deepEqual(parsePartHeaders(disposition(`name="cv"; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf`)), {
      name: 'cv',
      filename: 'résumé.pdf',
      mimetype: 'application/pdf',
    });
    assert.equal(
      parsePartHeaders(disposition(`name="cv"; filename="resume.pdf"; filename*=utf-8''r%C3%A9sum%C3%A9.pdf`)).filename,
      'résumé.pdf',
    );
    assert.equal(parsePartHeaders(disposition(`name="cv"; filename*=ISO-8859-1'en'caf%E9.txt`)).filename, 'café.txt');
  });

  it('keeps the checks file names get: directories and control characters are dropped', () => {
    assert.equal(parsePartHeaders(disposition(`name="f"; filename*=UTF-8''..%2F..%2Fetc%2Fpasswd`)).filename, 'passwd');
    assert.equal(parsePartHeaders(disposition(`name="f"; filename*=UTF-8''a%00b.txt`)).filename, 'ab.txt');
  });

  it('falls back to filename= when filename* is malformed or in another charset', () => {
    assert.equal(
      parsePartHeaders(disposition(`name="f"; filename="plain.txt"; filename*=UTF-8''%E0%A4%A`)).filename,
      'plain.txt',
    );
    assert.equal(
      parsePartHeaders(disposition(`name="f"; filename="plain.txt"; filename*=koi8-r''%C1`)).filename,
      'plain.txt',
    );
    assert.equal(parsePartHeaders(disposition(`name="f"; filename*=UTF-8''%E0%A4%A`)).filename, null);
  });
});
