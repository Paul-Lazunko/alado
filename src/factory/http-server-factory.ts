import { SecureContextOptions } from 'tls';
import http, { IncomingMessage, Server, ServerOptions, ServerResponse } from 'http';
import https from 'https';
import { RequestProcessorOptions } from '@options';
import { RequestProcessor } from '@request-processor';

function hasSecureContextOptions(ssl?: SecureContextOptions): boolean {
  return Boolean(ssl) && typeof ssl === 'object' && Object.keys(ssl as SecureContextOptions).length > 0;
}

/**
 * HTTPS is chosen by `ssl` alone: `serverOptions` (timeouts, header limits, ...) apply to either
 * server and never switch an HTTP server to HTTPS without a certificate.
 */
export function httpServerFactory(
  requestProcessorOptions: RequestProcessorOptions,
  serverOptions: ServerOptions = {},
  ssl?: SecureContextOptions,
): Server<typeof IncomingMessage, typeof ServerResponse> {
  const requestProcessor: RequestProcessor = new RequestProcessor(requestProcessorOptions);
  const handler = requestProcessor.process.bind(requestProcessor);
  const server: Server<typeof IncomingMessage, typeof ServerResponse> = hasSecureContextOptions(ssl)
    ? https.createServer({ ...ssl, ...serverOptions }, handler)
    : (http.createServer(serverOptions, handler) as Server<typeof IncomingMessage, typeof ServerResponse>);
  // A request with "Expect: 100-continue" waits for a "100 Continue" before sending its body. Node
  // sends one at once unless the server listens for checkContinue, which let a client upload a body
  // past the size limit, or to a route that refuses it (no credentials, 429), only to be refused
  // afterwards. Such requests are handled like any other, and the body parser sends the 100 Continue
  // when it starts reading the body: a request refused before that is answered without one.
  server.on('checkContinue', handler);
  return server;
}
