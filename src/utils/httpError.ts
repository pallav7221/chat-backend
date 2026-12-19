export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }

  static badRequest(msg: string, details?: unknown) {
    return new HttpError(400, msg, details);
  }

  static forbidden(msg = 'Forbidden') {
    return new HttpError(403, msg);
  }

  static notFound(msg = 'Not found') {
    return new HttpError(404, msg);
  }

  static conflict(msg: string) {
    return new HttpError(409, msg);
  }
}
