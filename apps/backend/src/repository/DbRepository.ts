import type { Offer, OfferPage } from '../domains/Offer';
import type {
  OfferAnalyzed,
  OfferUpdateResult,
} from '../domains/OfferAnalyzed';
import type { OfferFilter } from '../domains/OfferFilter';

export interface DbRepository {
  createOffers(offers: Offer[]): Promise<Offer[]>;
  getOffers(filter: OfferFilter): Promise<OfferPage>;
  updateAnalyzed(items: OfferAnalyzed[]): Promise<OfferUpdateResult>;
}
