import type { z } from 'zod';

import { BadRequestError } from '../errors';

export const parse = <T extends z.ZodType>(
  schema: T,
  data: unknown,
): z.output<T> => {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw BadRequestError.fromIssues('Validation failed', r.error.issues);
  }
  return r.data;
};
