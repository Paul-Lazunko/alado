export type ResponseError = {
  message: string;
};

export type Response<T> = {
  title?: string;
  entity?: string;
  description?: string;
  statusCode: number;
  // a list for a header sent more than once: Set-Cookie with one cookie per value (RFC 6265 3)
  headers?: Record<string, string | string[]>;
  body?: T | ResponseError;
};
