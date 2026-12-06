import type {
  Offer,
  OfferPage,
  OfferUpdateResult,
} from '@offers-api/contracts';

import type { OfferAnalyzed } from '../domains/OfferAnalyzed';
import type { OfferFilter } from '../domains/OfferFilter';

export interface DbRepository {
  createOffers(offers: Offer[]): Promise<Offer[]>;
  getOffers(filter: OfferFilter): Promise<OfferPage>;
  updateAnalyzed(items: OfferAnalyzed[]): Promise<OfferUpdateResult>;
}
