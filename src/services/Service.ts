import type { Offer, OfferPage } from '../domains/Offer';
import type { OfferFilter } from '../domains/OfferFilter';

export interface Service {
  createOffers(offers: Offer[]): Promise<Offer[]>;
  getOffers(filter: OfferFilter): Promise<OfferPage>;
}
