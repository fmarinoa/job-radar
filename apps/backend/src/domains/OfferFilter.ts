import { checkSchema } from '@offers-api/utils';
import { z } from 'zod';

import { BadRequestError } from '../errors';

export const schema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(10),
  nextToken: z.string().optional(),
  publishedFrom: z.coerce.number().int().optional(),
  analyzed: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export class OfferFilter {
  limit: number;
  nextToken?: string;
  publishedFrom?: number;
  analyzed?: boolean;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instance(data: unknown) {
    return new OfferFilter(checkSchema(schema, data, BadRequestError));
  }
}
