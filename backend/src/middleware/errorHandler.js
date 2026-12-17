import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError, sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    code: 'ROUTE_NOT_FOUND',
    message: `Route ${req.method} ${req.originalUrl} does not exist`,
  });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(
      Object.entries(err.errors).map(([field, e]) => [field, e.message])
    );
    return sendError(res, {
      statusCode: 400,
      code: 'DATABASE_VALIDATION_ERROR',
      message: 'Database validation failed',
      details,
    });
  }

  if (err instanceof mongoose.Error.CastError) {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_IDENTIFIER',
      message: `Invalid identifier format for field '${err.path}'`,
    });
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_RECORD',
      message: `A record with that ${fields.join(', ') || 'value'} already exists`,
    });
  }

  if (env.NODE_ENV !== 'test') {
    console.error('Unhandled backend error:', err);
  }

  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_SERVER_ERROR',
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error',
  });
}
