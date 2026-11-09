import { randomUUID } from 'node:crypto';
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
import type { DbRepository } from './DbRepository';

// ponytail: no offers before this month, lower it if older ones get loaded
const FIRST_PUBLISHED_MONTH = 202503;

interface DynamoRepositoryImpProps {
  client: DynamoDBDocumentClient;
  tableName?: string;
}

export class DynamoRepositoryImp implements DbRepository {
  constructor(private readonly props: DynamoRepositoryImpProps) {
    if (!props.tableName) {
      throw new Error('Table name is required');
    }
  }

  async createOffers(offers: Offer[]): Promise<Offer[]> {
    const { tableName, client } = this.props;
    const createdOffers = offers.map((o) => this.marshalOffer(o));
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

    return createdOffers.map((item) => this.unmarshalOffer(item));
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
      items.push(...Items.map((item) => this.unmarshalOffer(item)));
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

  private marshalOffer(offer: Offer) {
    const { publishedHowLongHours, ...rest } = offer;
    return {
      ...rest,
      id: randomUUID(),
      creationDate: Date.now(),
    };
  }

  // biome-ignore lint/suspicious/noExplicitAny: raw DynamoDB item
  private unmarshalOffer(item: any) {
    return new Offer({
      id: item.id,
      title: item.title,
      description: item.description,
      link: item.link,
      location: item.location,
      publishedDate: item.publishedDate,
      publishedMonth: item.publishedMonth,
      creationDate: item.creationDate,
      employer: {
        name: item.employer.name,
        linkProfile: item.employer.linkProfile,
      },
      recruiter: {
        name: item.recruiter.name,
        linkProfile: item.recruiter.linkProfile,
      },
    });
  }
}
