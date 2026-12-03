import { z } from 'zod';

import { parse } from './parse';

const analyzed = z.object({ id: z.string(), analyzed: z.boolean() });

export const schemaForUpdate = z.array(analyzed).min(1).max(50);

export const schemaUpdateResult = z.object({
  updated: z.array(analyzed.extend({ updateDate: z.number() })),
  failed: z.array(z.object({ id: z.string(), reason: z.string() })),
});

export type OfferUpdateResult = z.infer<typeof schemaUpdateResult>;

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
    return parse(schemaForUpdate, data).map((item) => new OfferAnalyzed(item));
  }
}
