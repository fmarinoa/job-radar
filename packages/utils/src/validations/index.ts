import type { IssuesFactory } from '@fmarinoa/error-catalog';
import type { z } from 'zod';

export const checkSchema = <T extends z.ZodType>(
  schema: T,
  data: unknown,
  errorClass: IssuesFactory,
  message: string = 'Validation failed',
): z.output<T> => {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw errorClass.fromIssues(message, r.error.issues);
  }
  return r.data;
};
