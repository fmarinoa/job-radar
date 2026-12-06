import type { Analysis, Offer } from '@offers-api/contracts';

export class Match {
  offerId: string;
  analysis: Analysis;
  offer: Offer;
}
