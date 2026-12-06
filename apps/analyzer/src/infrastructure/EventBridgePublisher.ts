import type { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { PutEventsCommand } from '@aws-sdk/client-eventbridge';
import {
  EVENT_DETAIL_TYPE,
  EVENT_SOURCE,
  type OffersAnalyzedEventDetail,
} from '@offers-api/contracts';

import type { EventPublisher } from '../application/ports';
import type { Match } from '../domain/Analysis';
import { EventPublishError } from '../errors';

interface EventBridgePublisherProps {
  client: Pick<EventBridgeClient, 'send'>;
}

export class EventBridgePublisher implements EventPublisher {
  constructor(private readonly props: EventBridgePublisherProps) {}

  async publish(matches: Match[]): Promise<void> {
    const out = await this.props.client.send(
      new PutEventsCommand({
        Entries: [
          {
            Source: EVENT_SOURCE,
            DetailType: EVENT_DETAIL_TYPE,
            Detail: JSON.stringify(toEventDetail(matches)),
          },
        ],
      }),
    );
    if (out.FailedEntryCount) {
      throw new EventPublishError({
        detail: {
          failedEntries: out.FailedEntryCount,
          errors: out.Entries?.filter((e) => e.ErrorCode).map(
            ({ ErrorCode, ErrorMessage }) => ({ ErrorCode, ErrorMessage }),
          ),
        },
      });
    }
  }
}

// Tipado con el contrato: si el shape diverge, no compila.
const toEventDetail = (matches: Match[]): OffersAnalyzedEventDetail => ({
  matches: matches.map(({ analysis, offer }) => ({ analysis, offer })),
});
