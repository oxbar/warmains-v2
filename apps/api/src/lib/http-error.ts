/** Transport-agnostic application error carrying an HTTP status. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'error',
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }

  static badRequest(message: string, details?: unknown) {
    return new HttpError(400, message, 'bad_request', details);
  }
  static unauthorized(message = 'Authentication required') {
    return new HttpError(401, message, 'unauthorized');
  }
  static forbidden(message = 'You are not allowed to do that') {
    return new HttpError(403, message, 'forbidden');
  }
  static notFound(message = 'Resource not found') {
    return new HttpError(404, message, 'not_found');
  }
  static conflict(message: string) {
    return new HttpError(409, message, 'conflict');
  }
}
