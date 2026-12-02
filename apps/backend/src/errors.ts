import { defineErrors } from '@fmarinoa/error-catalog';

export const errors = defineErrors({
  BadRequestError: { statusCode: 400, message: 'Bad Request' },
  UnauthorizedError: { statusCode: 401, message: 'Unauthorized' },
  NotFoundError: { statusCode: 404, message: 'Resource Not Found' },
  InternalError: { statusCode: 500, message: 'Internal Server Error' },
});

export const {
  BadRequestError,
  UnauthorizedError,
  NotFoundError,
  InternalError,
} = errors;
