import type { OfferPage, OfferUpdateResult } from '@offers-api/contracts';

import { Offer } from '../domains/Offer';
import type { OfferAnalyzed } from '../domains/OfferAnalyzed';
import type { OfferFilter } from '../domains/OfferFilter';
import type { DbRepository } from '../repository/DbRepository';
import type { Service } from './Service';

interface ServiceImpProps {
  db: DbRepository;
}

export class ServiceImp implements Service {
  constructor(private readonly props: ServiceImpProps) {}

  async createOffers(offers: Offer[]): Promise<Offer[]> {
    offers.map((o) => o.setPublishedDate());
    const res = await this.props.db.createOffers(offers);
    return res.map((r) => new Offer({ id: r.id }));
  }

  getOffers(filter: OfferFilter): Promise<OfferPage> {
    return this.props.db.getOffers(filter);
  }

  updateAnalyzed(items: OfferAnalyzed[]): Promise<OfferUpdateResult> {
    const unique = [...new Map(items.map((i) => [i.id, i])).values()];
    return this.props.db.updateAnalyzed(unique);
  }
}
