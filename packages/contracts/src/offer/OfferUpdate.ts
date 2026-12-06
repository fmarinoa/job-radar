import { z } from 'zod';

const schemaOfferUpdate = z.object({
  id: z.string(),
  analyzed: z.boolean(),
});

export const schemaOfferUpdates = z.array(schemaOfferUpdate).min(1).max(50);

export const schemaOfferUpdateResult = z.object({
  updated: z.array(schemaOfferUpdate.extend({ updateDate: z.number() })),
  failed: z.array(z.object({ id: z.string(), reason: z.string() })),
});

export type OfferUpdates = z.infer<typeof schemaOfferUpdates>;
export type OfferUpdateResult = z.infer<typeof schemaOfferUpdateResult>;
