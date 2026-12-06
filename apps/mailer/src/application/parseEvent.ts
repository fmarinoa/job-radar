import {
  type AnalyzedOffer,
  schemaOffersAnalyzedEvent,
} from '@offers-api/contracts';

import { InvalidEventError } from '../errors';

export function parseEvent(event: unknown): AnalyzedOffer[] {
  const parsed = schemaOffersAnalyzedEvent.safeParse(event);
  if (!parsed.success) {
    throw InvalidEventError.fromIssues(
      'Invalid OffersAnalyzed event',
      parsed.error.issues,
    );
  }
  return parsed.data.detail.matches;
}
