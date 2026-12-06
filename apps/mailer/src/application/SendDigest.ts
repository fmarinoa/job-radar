import type { OffersAnalyzedEventDetail } from '@offers-api/contracts';

import type { Mailer } from './ports';
import { renderDigest } from './renderDigest';

interface SendDigestProps {
  mailer: Mailer;
}

export class SendDigest {
  constructor(private readonly props: SendDigestProps) {}

  async run(offers: OffersAnalyzedEventDetail): Promise<void> {
    const { mailer } = this.props;

    const uniqueOffers = Array.from(
      new Map(offers.map((o) => [o.offer.id, o])).values(),
    );

    if (!uniqueOffers.length) {
      console.info('No matches found, skipping digest');
      return;
    }

    // ponytail: at-least-once. Si SES falla tras aceptar el envio, un reintento
    // de la Lambda puede mandar el digest dos veces; aceptable para un resumen diario.
    await mailer.send(renderDigest(uniqueOffers));
  }
}
