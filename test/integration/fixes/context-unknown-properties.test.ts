import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AladoServer } from '../../../src';
import { baseOptions } from '../../helpers/http';

const context = (extra: Record<string, unknown> = {}): any => ({
  title: 'route',
  options: { allowUnknownFields: false, isHidden: true },
  request: {},
  response: { statusCode: 200, body: {} },
  ...extra,
});
const rule = { inputProperty: 'auth.user.role', expectedValue: 'admin', statusCode: 403, message: 'Forbidden' };
const ok = () => ({ statusCode: 200, body: {} });

describe('a name in a route context that is not a property', () => {
  it('is refused when the route is defined, so a misspelled accessControl cannot leave it open', () => {
    const app = new AladoServer(baseOptions('fix-context-unknown-properties-1'));
    assert.throws(
      () => app.get('/admin', context({ acessControl: [rule] }), ok),
      /Context\.acessControl is not a property of a route context: use title, auth, accessControl,/,
    );
    assert.throws(() => app.get('/limited', context({ ratelimit: { requests: 1, windowMs: 1000 } }), ok), /ratelimit/);
    assert.throws(() => app.get('/hooked', context({ hook: {} }), ok), /Context\.hook is not a property/);
  });

  it('every property is still taken', () => {
    const app = new AladoServer(baseOptions('fix-context-unknown-properties-2'));
    assert.doesNotThrow(() =>
      app.get(
        '/all',
        context({
          auth: {
            inputProperty: 'headers.authorization',
            outputProperty: 'auth.user',
            handler: async () => ({ role: 'admin' }),
            error: { statusCode: 401, message: 'Unauthorized' },
          },
          accessControl: [rule],
          hooks: { beforeHandler: () => undefined },
          rateLimit: { requests: 5, windowMs: 1000 },
        }),
        ok,
      ),
    );
  });
});
