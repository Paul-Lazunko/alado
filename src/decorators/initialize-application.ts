import { isDeepStrictEqual } from 'util';

import { AladoServerOptions, AnyClass, ControllerFactory, InitializeApplicationOptions } from '@options';
import { injector } from '@injector';
import { DEFAULT_ID } from '@const';
import { AladoServer } from '@alado';
import { initializeInjector } from './initialize-injector';
import { controllerInstances } from './controller-instances';
import { distinguishControllerBuildStrategy, safeLog } from '@helper';

// appId -> the serverOptions its server was created with, and a copy taken before the server read them
const createdWith: Map<string, { given: AladoServerOptions; copy: AladoServerOptions }> = new Map();

function copyOptions(options: AladoServerOptions): AladoServerOptions {
  return {
    ...options,
    ...(options.cors ? { cors: { ...options.cors } } : {}),
    ...(options.openApiDoc ? { openApiDoc: { ...options.openApiDoc } } : {}),
  };
}

/**
 * A server is created once per appId; a later call adds its controllers to it. Other serverOptions
 * in that call (another port, logger or CORS setting) were dropped without a word: they are
 * reported, so a second application meant to run on its own is noticed (give it its own appId).
 */
function reportIgnoredOptions(appId: string, serverOptions: AladoServerOptions): void {
  const first = createdWith.get(appId);
  if (!first || serverOptions === first.given || isDeepStrictEqual(copyOptions(serverOptions), first.copy)) {
    return;
  }
  safeLog(
    serverOptions.logger ?? first.given.logger ?? (console as any),
    'log',
    `alado: initializeApplication was called again for appId "${appId}" with other serverOptions; the server ` +
      `of that appId exists already, so they are ignored and its controllers are added to it. Give another ` +
      `application its own appId (in its HTTP decorators too).`,
  );
}

export function initializeApplication(initializeApplicationOptions: InitializeApplicationOptions): AladoServer {
  initializeInjector();
  const { serverOptions, controllers } = initializeApplicationOptions;
  const appId: string = serverOptions.appId || DEFAULT_ID;
  if (injector.injected.appMapping[appId]) {
    reportIgnoredOptions(appId, serverOptions);
  } else {
    const copy: AladoServerOptions = copyOptions(serverOptions);
    injector.injected.appMapping[appId] = new AladoServer(serverOptions);
    createdWith.set(appId, { given: serverOptions, copy });
  }
  const app: AladoServer = injector.injected.appMapping[appId];
  for (const data of controllers) {
    const strategy = distinguishControllerBuildStrategy(data);
    let controller: AnyClass;
    let options: any[] = [];
    switch (strategy) {
      case 'simple':
        controller = data as AnyClass;
        break;
      case 'complex':
        controller = (data as ControllerFactory<AnyClass, any>).controller;
        options = (data as ControllerFactory<AnyClass, any>).options;
        break;
    }
    if (controller) {
      controllerInstances.set(controller.prototype, new controller(...options));
    }
  }
  const shadowApp = injector.injected.shadowAppMapping[appId];
  if (Array.isArray(shadowApp) && shadowApp.length) {
    // in declaration order: it decides the order of the OpenAPI document and of conflict errors
    while (shadowApp.length) {
      const fn = shadowApp.shift();
      fn(app);
    }
  }
  return app;
}
