export class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function sendSuccess(res, { statusCode = 200, message = 'OK', data = null, meta = undefined } = {}) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export function sendError(res, { statusCode = 500, code = 'INTERNAL_ERROR', message = 'An unexpected error occurred', details = undefined } = {}) {
  const errorPayload = {
    code,
    message,
  };
  if (details !== undefined) {
    errorPayload.details = details;
  }
  return res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
}
