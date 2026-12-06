import type { Analysis, Offer } from '@offers-api/contracts';

import type { Match } from '../domain/Analysis';

export interface FailedId {
  id: string;
  reason: string;
}

export interface OffersSource {
  getPending(publishedFrom: number): Promise<Offer[]>;
  markAnalyzed(ids: string[]): Promise<FailedId[]>;
}

export interface OfferAnalyzer {
  analyze(offer: Offer): Promise<Analysis>;
}

export interface MatchStore {
  save(matches: Match[]): Promise<void>;
}

export interface EventPublisher {
  publish(matches: Match[]): Promise<void>;
}
