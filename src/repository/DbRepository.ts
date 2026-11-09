import type { Offer, OfferPage } from '../domains/Offer';
import type { OfferFilter } from '../domains/OfferFilter';

export interface DbRepository {
  createOffers(offers: Offer[]): Promise<Offer[]>;
  getOffers(filter: OfferFilter): Promise<OfferPage>;
}
