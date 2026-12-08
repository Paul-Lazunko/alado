import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, multipart } from '../../helpers/http';

function upload(port: number, form: { body: Buffer; contentType: string }): Promise<number> {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: '/avatar',
        agent: false,
        headers: { 'Content-Type': form.contentType, 'Content-Length': form.body.length },
      },
      (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode as number));
      },
    );
    request.on('error', reject);
    request.end(form.body);
  });
}

describe('an upload declared with another name of a checked type', () => {
  it('has its content checked against that type', async () => {
    const aliases = [
      'image/jpg',
      'image/pjpeg',
      'image/x-png',
      'application/x-pdf',
      'application/x-zip-compressed',
    ];
    const app = new AladoServer(baseOptions('fix-file-signature-aliases-1'));
    app.post(
      '/avatar',
      {
        title: 'avatar',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          files: {
            file: {
              required: true,
              mimetypes: aliases,
              maxSize: 10_000,
              requiredError: { statusCode: 400, message: 'file' },
              maxSizeError: { statusCode: 413, message: 'size' },
              mimetypeError: { statusCode: 415, message: 'type' },
            },
          },
        },
        response: { statusCode: 200, body: {} },
      } as any,
      () => ({ statusCode: 200, body: { ok: true } }),
    );
    const port = await listen(app);
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    const real: Record<string, Buffer> = {
      'image/jpg': Buffer.from([
        0xff,
        0xd8,
        0xff,
        0xe0,
        0,
        0x10,
      ]),
      'image/pjpeg': Buffer.from([
        0xff,
        0xd8,
        0xff,
        0xe1,
        0,
        0x10,
      ]),
      'image/x-png': Buffer.from([
        0x89,
        0x50,
        0x4e,
        0x47,
        0x0d,
        0x0a,
        0x1a,
        0x0a,
        0,
      ]),
      'application/x-pdf': Buffer.from('%PDF-1.7\n'),
      'application/x-zip-compressed': Buffer.from([
        0x50,
        0x4b,
        0x03,
        0x04,
        0,
      ]),
    };
    try {
      for (const type of aliases) {
        const fake = multipart([{ name: 'file', value: html, filename: 'x', contentType: type }]);
        assert.equal(await upload(port, fake), 415, `${type} holding HTML`);
        const genuine = multipart([{ name: 'file', value: real[type], filename: 'x', contentType: type }]);
        assert.equal(await upload(port, genuine), 200, `${type} holding its format`);
      }
    } finally {
      await close(app);
    }
  });
});
