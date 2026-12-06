import { z } from 'zod';

export const schemaAnalysis = z.object({
  score: z.int().min(0).max(100),
  verdict: z.enum(['apply', 'skip']),
  reasons: z.array(z.string()),
  missingSkills: z.array(z.string()),
  redFlags: z.array(z.string()),
  hardFilterViolated: z.boolean(),
});

export const schemaOfferAnalysis = schemaAnalysis.extend({
  id: z.string(),
  offerId: z.string(),
  creationDate: z.number(),
});

export type Analysis = z.infer<typeof schemaAnalysis>;
export type OfferAnalysis = z.infer<typeof schemaOfferAnalysis>;
