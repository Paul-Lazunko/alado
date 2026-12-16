import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { defineResponse, get, initializeApplication } from '../../../src';
import { baseOptions, close, listen, send } from '../../helpers/http';

const json = { 'Content-Type': 'application/json' };

describe('a route declared in a class a controller extends', () => {
  it('runs on the instance of the controller, with what its constructor set', async () => {
    const appId = 'fix-inherited-controller-routes-1';
    class BaseController {
      protected readonly service: string;

      constructor(service: string = 'base') {
        this.service = service;
      }

      @get('/inherited/health', { appId })
      @defineResponse({ statusCode: 200, headers: json, body: {} })
      async health() {
        return { statusCode: 200, headers: json, body: { service: this.service ?? null } };
      }
    }
    class UserController extends BaseController {
      @get('/inherited/users', { appId })
      @defineResponse({ statusCode: 200, headers: json, body: {} })
      async list() {
        return { statusCode: 200, headers: json, body: { service: this.service ?? null } };
      }
    }
    const app = initializeApplication({
      serverOptions: baseOptions(appId),
      controllers: [{ controller: UserController, options: ['users'] }],
    });
    const port = await listen(app);
    try {
      assert.deepEqual((await send(port, { path: '/inherited/users' })).json(), { service: 'users' });
      assert.deepEqual((await send(port, { path: '/inherited/health' })).json(), { service: 'users' });
    } finally {
      await close(app);
    }
  });

  it('a class listed as a controller itself keeps its own instance, whatever the order', async () => {
    for (const order of [
      'base first',
      'base last',
    ]) {
      const appId = `fix-inherited-controller-routes-2-${order.replace(' ', '-')}`;
      class BaseController {
        public name: string = 'base';

        @get('/own/base', { appId })
        @defineResponse({ statusCode: 200, headers: json, body: {} })
        async base() {
          return { statusCode: 200, headers: json, body: { name: this.name } };
        }
      }
      class ChildController extends BaseController {
        public name: string = 'child';

        @get('/own/child', { appId })
        @defineResponse({ statusCode: 200, headers: json, body: {} })
        async child() {
          return { statusCode: 200, headers: json, body: { name: this.name } };
        }
      }
      const app = initializeApplication({
        serverOptions: baseOptions(appId),
        controllers:
          order === 'base first'
            ? [
                BaseController,
                ChildController,
              ]
            : [
                ChildController,
                BaseController,
              ],
      });
      const port = await listen(app);
      try {
        assert.deepEqual((await send(port, { path: '/own/base' })).json(), { name: 'base' }, order);
        assert.deepEqual((await send(port, { path: '/own/child' })).json(), { name: 'child' }, order);
      } finally {
        await close(app);
      }
    }
  });
});
