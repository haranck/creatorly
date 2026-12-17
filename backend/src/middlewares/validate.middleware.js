import { ERROR_MESSAGES } from '../constants/messages.js';
import { STATUS_CODES } from '../constants/statusCodes.js';
import { ApiError } from '../utils/ApiError.js';

export function validate(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse({
      body: req.body ?? {},
      params: req.params ?? {},
      query: req.query ?? {},
    });

    if (!result.success) {
      const formattedErrors = result.error.issues.map((issue) => ({
        field: issue.path.filter((segment) => segment !== 'body').join('.') || 'body',
        message: issue.message,
      }));

      const primaryMessage = formattedErrors[0]?.message || ERROR_MESSAGES.VALIDATION_FAILED;
      return next(new ApiError(STATUS_CODES.BAD_REQUEST, primaryMessage, formattedErrors));
    }

    if (result.data.body) {
      req.body = result.data.body;
    }
    if (result.data.params) {
      Object.assign(req.params, result.data.params);
    }
    if (result.data.query) {
      Object.assign(req.query, result.data.query);
    }

    return next();
  };
}
