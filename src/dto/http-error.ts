/**
 * An error meant for the client: thrown from a handler (or anything it calls), it is answered with
 * its status and message. Other Error objects are answered with a generic 500, whatever properties
 * they carry: an error from a library or an SDK often has a `statusCode` and a message describing
 * internals (hosts, resource names), which must not reach the client.
 */
import { STATUS_CODES } from 'http';

export class HttpError extends Error {
  public readonly statusCode: number;

  /** `message` left out or empty: the reason phrase of the status ("Not Found" for 404). */
  constructor(statusCode: number, message?: string) {
    // checked here: an HttpError with another status was answered with a generic 500 when thrown,
    // far from the line that built it (new HttpError(302, ...), new HttpError('404', ...))
    if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
      throw new RangeError(`HttpError statusCode should be a whole number from 400 to 599, got ${String(statusCode)}`);
    }
    super(message || STATUS_CODES[statusCode] || 'Error');
    this.name = 'HttpError';
    this.statusCode = statusCode;
  }
}
