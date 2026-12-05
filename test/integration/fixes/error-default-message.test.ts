import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer, HttpError } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context = (title: string): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
});

describe('an error for the client without a message', () => {
  it('is answered with its status and the reason phrase of that status', async () => {
    const app = new AladoServer(baseOptions('fix-error-default-message-1'));
    app.get('/object', context('object'), () => {
      throw { statusCode: 404 };
    });
    app.get('/empty', context('empty'), () => {
      throw { statusCode: 409, message: '' };
    });
    app.get('/http-error', context('http-error'), () => {
      throw new HttpError(403);
    });
    app.get('/teapot', context('teapot'), () => {
      throw new HttpError(422, '');
    });
    app.get('/own', context('own'), () => {
      throw new HttpError(404, 'No such order');
    });
    const port = await listen(app);
    try {
      const expected: Record<
        string,
        [
          number,
          string,
        ]
      > = {
        '/object': [
          404,
          'Not Found',
        ],
        '/empty': [
          409,
          'Conflict',
        ],
        '/http-error': [
          403,
          'Forbidden',
        ],
        '/teapot': [
          422,
          'Unprocessable Entity',
        ],
        '/own': [
          404,
          'No such order',
        ],
      };
      for (const [
        path,
        [
          status,
          message,
        ],
      ] of Object.entries(expected)) {
        const r = await send(port, { path });
        assert.equal(r.status, status, path);
        assert.deepEqual(r.json(), { message }, path);
      }
    } finally {
      await close(app);
    }
  });

  it('as an HttpError has the reason phrase as its message', () => {
    assert.equal(new HttpError(404).message, 'Not Found');
    assert.equal(new HttpError(503, '').message, 'Service Unavailable');
    assert.equal(new HttpError(400, 'Bad id').message, 'Bad id');
  });
});
