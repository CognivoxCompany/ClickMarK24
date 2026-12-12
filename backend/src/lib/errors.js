// Throw an ApiError anywhere in a route; the central error handler turns it into JSON.
export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new ApiError(400, msg, details);
export const unauthorized = (msg = 'Sign in required') => new ApiError(401, msg);
export const forbidden = (msg = 'You do not have access to this') => new ApiError(403, msg);
export const notFound = (what = 'Resource') => new ApiError(404, `${what} not found`);
export const conflict = (msg, details) => new ApiError(409, msg, details);
