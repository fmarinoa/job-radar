import { z } from 'zod';

import { schemaOffer } from './Offer';
import { schemaAnalysis } from './OfferAnalysis';

export const EVENT_SOURCE = 'offers.analyzer';
export const EVENT_DETAIL_TYPE = 'OffersAnalyzed';

export const schemaAnalyzedOffer = z.object({
  analysis: schemaAnalysis,
  offer: schemaOffer,
});

// EventBridge exige que `detail` sea un objeto JSON: un array lo rechaza con MalformedDetail.
export const detailSchema = z.object({ matches: z.array(schemaAnalyzedOffer) });

export const schemaOffersAnalyzedEvent = z.object({
  source: z.literal(EVENT_SOURCE),
  'detail-type': z.literal(EVENT_DETAIL_TYPE),
  detail: detailSchema,
});

export type AnalyzedOffer = z.infer<typeof schemaAnalyzedOffer>;
export type OffersAnalyzedEventDetail = z.infer<typeof detailSchema>;
export type OffersAnalyzedEvent = z.infer<typeof schemaOffersAnalyzedEvent>;
