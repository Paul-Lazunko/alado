import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, multipart } from '../../helpers/http';

function upload(port: number, form: { body: Buffer; contentType: string }): Promise<{ status: number; json: any }> {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: '/upload',
        agent: false,
        headers: { 'Content-Type': form.contentType, 'Content-Length': form.body.length },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode as number, json: JSON.parse(Buffer.concat(chunks).toString()) }),
        );
      },
    );
    request.on('error', reject);
    request.end(form.body);
  });
}

describe("a file field sent as name[] with repeatedFiles: 'last'", () => {
  it('is the declared field name, holding the last file', async () => {
    const app = new AladoServer(baseOptions('fix-bracketed-file-field-1', { parsing: { maxFilesPerField: 0 } }));
    app.post(
      '/upload',
      {
        title: 'upload',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          files: {
            docs: {
              required: true,
              mimetypes: ['text/plain'],
              maxSize: 1000,
              requiredError: { statusCode: 400, message: 'docs required' },
              maxSizeError: { statusCode: 413, message: 'big' },
              mimetypeError: { statusCode: 415, message: 'type' },
            },
          },
        },
        response: { statusCode: 200, body: {} },
      } as any,
      (request: any) => ({
        statusCode: 200,
        body: { name: request.files.docs.filename, list: Array.isArray(request.files.docs) },
      }),
    );
    const port = await listen(app);
    try {
      const one = await upload(
        port,
        multipart([{ name: 'docs[]', value: 'a', filename: 'a.txt', contentType: 'text/plain' }]),
      );
      assert.equal(one.status, 200);
      assert.deepEqual(one.json, { name: 'a.txt', list: false });
      const two = await upload(
        port,
        multipart([
          { name: 'docs[]', value: 'a', filename: 'a.txt', contentType: 'text/plain' },
          { name: 'docs[]', value: 'b', filename: 'b.txt', contentType: 'text/plain' },
        ]),
      );
      assert.deepEqual(two.json, { name: 'b.txt', list: false });
    } finally {
      await close(app);
    }
  });

  it('counts against maxFilesPerField like the plain name', async () => {
    const app = new AladoServer(baseOptions('fix-bracketed-file-field-2'));
    app.post(
      '/upload',
      {
        title: 'upload',
        options: { allowUnknownFields: false, isHidden: true },
        request: {
          files: {
            docs: {
              mimetypes: ['text/plain'],
              maxSize: 1000,
              requiredError: { statusCode: 400, message: 'docs required' },
              maxSizeError: { statusCode: 413, message: 'big' },
              mimetypeError: { statusCode: 415, message: 'type' },
            },
          },
        },
        response: { statusCode: 200, body: {} },
      } as any,
      () => ({ statusCode: 200, body: {} }),
    );
    const port = await listen(app);
    try {
      const mixed = await upload(
        port,
        multipart([
          { name: 'docs', value: 'a', filename: 'a.txt', contentType: 'text/plain' },
          { name: 'docs[]', value: 'b', filename: 'b.txt', contentType: 'text/plain' },
        ]),
      );
      assert.equal(mixed.status, 400);
    } finally {
      await close(app);
    }
  });
});
