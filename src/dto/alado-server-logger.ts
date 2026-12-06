import console from 'console';
/** The request an error happened in: its method and its path, without the query string. */
export type RequestLogContext = { method: string; path: string };

// methods may be sync or async; a promise they return is watched for rejection, not awaited. `error`
// gets the request the error happened in as a second argument, when there is one
export interface AladoServerLogger {
  log: (...args: any[]) => void | Promise<unknown>;
  error: (error: Error, context?: RequestLogContext) => void | Promise<unknown>;
}
