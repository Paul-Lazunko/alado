import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const context = (title: string): any => ({
  title,
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
});

describe('a handler that answers with a status above 599', () => {
  it('gets 500 and a log naming the route; 599 and below are sent', async () => {
    const errors: Error[] = [];
    const app = new AladoServer(
      baseOptions('fix-status-above-599-1', { logger: { log: () => undefined, error: (e: Error) => errors.push(e) } }),
    );
    for (const status of [
      599,
      600,
      700,
      999,
    ]) {
      app.get(`/s${status}`, context(`s${status}`), () => ({ statusCode: status, body: { a: 1 } }));
    }
    const port = await listen(app);
    try {
      assert.equal((await send(port, { path: '/s599' })).status, 599);
      assert.deepEqual(errors, []);
      for (const status of [
        600,
        700,
        999,
      ]) {
        const r = await send(port, { path: `/s${status}` });
        assert.equal(r.status, 500, String(status));
        assert.equal(
          errors.pop()?.message,
          `Handler of GET /s${status} returned a response with statusCode ${status}: HTTP statuses go from 200 to 599`,
        );
      }
    } finally {
      await close(app);
    }
  });
});
