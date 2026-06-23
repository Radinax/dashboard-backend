/**
 * A typed application error. Thrown anywhere in a service/route; the app's `onError`
 * turns it into a consistent JSON envelope `{ code, message, details? }`. Using a
 * stable machine `code` (not just the HTTP status) lets the client branch reliably.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const httpError = (status: number, code: string, message: string, details?: unknown) =>
  new ApiError(status, code, message, details);
