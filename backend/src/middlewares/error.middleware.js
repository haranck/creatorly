import { env } from '../config/env.js';
import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { ApiError } from '../utils/ApiError.js';

export function notFoundHandler(_req, _res, next) {
  next(new ApiError(STATUS_CODES.NOT_FOUND, ERROR_MESSAGES.ROUTE_NOT_FOUND));
}

function normalizeError(err) {
  if (err instanceof ApiError) {
    return err;
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_FAILED);
  }

  if (err?.name === 'ValidationError') {
    const errors = Object.values(err.errors || {}).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_FAILED, errors);
  }

  if (err?.name === 'CastError') {
    return new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.VALIDATION_FAILED);
  }

  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.IMAGE_TOO_LARGE);
    }
    return new ApiError(STATUS_CODES.BAD_REQUEST, ERROR_MESSAGES.INVALID_IMAGE_FILE);
  }

  if (err?.code === 11000) {
    const duplicateKey = Object.keys(err.keyPattern || err.keyValue || {})[0];
    const message =
      duplicateKey === 'email'
        ? ERROR_MESSAGES.DUPLICATE_EMAIL
        : duplicateKey === 'phone'
          ? ERROR_MESSAGES.DUPLICATE_PHONE
          : duplicateKey === 'username'
            ? ERROR_MESSAGES.DUPLICATE_USERNAME
            : ERROR_MESSAGES.VALIDATION_FAILED;
    return new ApiError(STATUS_CODES.CONFLICT, message);
  }

  if (
    err?.name === 'MongooseServerSelectionError' ||
    err?.name === 'MongoNetworkError' ||
    err?.name === 'MongoTimeoutError'
  ) {
    return new ApiError(STATUS_CODES.SERVICE_UNAVAILABLE, ERROR_MESSAGES.DATABASE_CONNECTION_FAILED);
  }

  return new ApiError(STATUS_CODES.INTERNAL_SERVER_ERROR, ERROR_MESSAGES.INTERNAL_SERVER_ERROR);
}

export function errorHandler(err, _req, res, _next) {
  const apiError = normalizeError(err);

  if (apiError.statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('[Error]', err?.name || 'Error', err?.message || 'Unexpected error');
  }

  const data = apiError.errors?.length ? { errors: apiError.errors } : {};

  res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    data,
  });
}
