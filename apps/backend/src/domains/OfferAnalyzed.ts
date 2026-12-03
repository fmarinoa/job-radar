import { z } from 'zod';

import { BadRequestError } from '../errors';

export const schemaForUpdate = z
  .array(z.object({ id: z.string(), analyzed: z.boolean() }))
  .min(1)
  .max(50);

export const schemaUpdateResult = z.object({
  updated: z.array(
    z.object({ id: z.string(), analyzed: z.boolean(), updateDate: z.number() }),
  ),
  failed: z.array(z.object({ id: z.string(), reason: z.string() })),
});

export interface OfferUpdateResult {
  updated: OfferAnalyzed[];
  failed: { id: string; reason: string }[];
}

export class OfferAnalyzed {
  id: string;
  analyzed: boolean;
  updateDate?: number;

  constructor(data?: unknown) {
    if (data) {
      Object.assign(this, data);
    }
  }

  static instance(data: unknown) {
    const { success, data: parsed, error } = schemaForUpdate.safeParse(data);
    if (!success) {
      throw BadRequestError.fromIssues('Validation failed', error.issues);
    }
    return parsed.map((item) => new OfferAnalyzed(item));
  }
}
