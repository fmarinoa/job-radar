import type { Analysis, Offer } from '@job-radar/contracts';

export class Match {
  offerId: string;
  analysis: Analysis;
  offer: Offer;
}
