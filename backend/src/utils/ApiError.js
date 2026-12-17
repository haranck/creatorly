import { STATUS_CODES } from '../constants/statusCodes.js';

export class ApiError extends Error {
  constructor(
    statusCode = STATUS_CODES.INTERNAL_SERVER_ERROR,
    message = 'Something went wrong',
    errors = [],
    code = null
  ) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
    this.success = false;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
