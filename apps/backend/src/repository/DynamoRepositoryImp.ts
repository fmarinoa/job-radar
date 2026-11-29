import { setTimeout } from 'node:timers/promises';
import {
  BatchWriteCommand,
  type BatchWriteCommandInput,
  type BatchWriteCommandOutput,
  type DynamoDBDocumentClient,
  QueryCommand,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';

import { Offer, type OfferPage } from '../domains/Offer';
import type { OfferFilter } from '../domains/OfferFilter';
import { marshalOffer, unmarshalOffer } from './common';
import type { DbRepository } from './DbRepository';

// ponytail: no offers before this month, lower it if older ones get loaded
const FIRST_PUBLISHED_MONTH = 202503;

interface DynamoRepositoryImpProps {
  client: DynamoDBDocumentClient;
  tableName: string;
}

export class DynamoRepositoryImp implements DbRepository {
  constructor(private readonly props: DynamoRepositoryImpProps) {}

  async createOffers(offers: Offer[]): Promise<Offer[]> {
    const { tableName, client } = this.props;
    const createdOffers = offers.map((o) => marshalOffer(o));
    let pending: BatchWriteCommandInput['RequestItems'] = {
      [tableName as string]: createdOffers.map((item) => ({
        PutRequest: { Item: item },
      })),
    };

    // ponytail: no retry cap, add one if throttling persists
    for (let attempt = 0; pending && Object.keys(pending).length; attempt++) {
      if (attempt) await setTimeout(2 ** attempt * 50);
      const { UnprocessedItems }: BatchWriteCommandOutput = await client.send(
        new BatchWriteCommand({ RequestItems: pending }),
      );
      pending = UnprocessedItems;
    }

    return createdOffers.map((item) => unmarshalOffer(item));
  }

  async getOffers({ limit, nextToken }: OfferFilter): Promise<OfferPage> {
    const { tableName, client } = this.props;
    const currentMonth = Offer.publishedMonthOf();
    const cursor = nextToken
      ? JSON.parse(Buffer.from(nextToken, 'base64url').toString())
      : {};
    let month = Math.min(cursor.month ?? currentMonth, currentMonth);
    let key: QueryCommandOutput['LastEvaluatedKey'] = cursor.key;
    const items: Offer[] = [];

    while (items.length < limit && month >= FIRST_PUBLISHED_MONTH) {
      const { Items = [], LastEvaluatedKey }: QueryCommandOutput =
        await client.send(
          new QueryCommand({
            TableName: tableName,
            IndexName: 'publishedMonthIndex',
            KeyConditionExpression: 'publishedMonth = :month',
            ExpressionAttributeValues: { ':month': month },
            ScanIndexForward: false,
            Limit: limit - items.length,
            ExclusiveStartKey: key,
          }),
        );
      items.push(...Items.map((item) => unmarshalOffer(item)));
      key = LastEvaluatedKey;
      // month exhausted, continue with the previous one (202601 -> 202512)
      if (!key) month = month % 100 === 1 ? month - 89 : month - 1;
    }

    return {
      items,
      nextToken:
        month >= FIRST_PUBLISHED_MONTH
          ? Buffer.from(JSON.stringify({ month, key })).toString('base64url')
          : undefined,
    };
  }
}
