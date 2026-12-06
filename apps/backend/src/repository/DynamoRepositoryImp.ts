import { setTimeout } from 'node:timers/promises';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  BatchWriteCommand,
  type BatchWriteCommandInput,
  type BatchWriteCommandOutput,
  type DynamoDBDocumentClient,
  QueryCommand,
  type QueryCommandOutput,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  type OfferPage,
  type OfferUpdateResult,
  yearMonthOf,
} from '@offers-api/contracts';
import { DateTime } from 'luxon';

import type { Offer } from '../domains/Offer';
import type { OfferAnalyzed } from '../domains/OfferAnalyzed';
import type { OfferFilter } from '../domains/OfferFilter';
import { InternalError } from '../errors';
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

  async updateAnalyzed(items: OfferAnalyzed[]): Promise<OfferUpdateResult> {
    const { tableName, client } = this.props;
    const updateDate = Date.now();
    const results = await Promise.allSettled(
      items.map(({ id, analyzed }) =>
        client.send(
          new UpdateCommand({
            TableName: tableName,
            Key: { id },
            UpdateExpression: 'SET analyzed = :a, updateDate = :u',
            ExpressionAttributeValues: { ':a': analyzed, ':u': updateDate },
            ConditionExpression: 'attribute_exists(id)',
            ReturnValues: 'UPDATED_NEW',
          }),
        ),
      ),
    );

    const result: OfferUpdateResult = { updated: [], failed: [] };
    results.forEach((r, i) => {
      const { id } = items[i];
      if (r.status === 'fulfilled') {
        const { Attributes = {} } = r.value;
        result.updated.push({
          id,
          analyzed: Attributes.analyzed,
          updateDate: Attributes.updateDate,
        });
      } else if (r.reason instanceof ConditionalCheckFailedException) {
        result.failed.push({ id, reason: 'Not Found' });
      } else {
        console.error(
          String(new InternalError({ detail: { id, error: r.reason } })),
        );
        result.failed.push({ id, reason: 'Internal Server Error' });
      }
    });
    return result;
  }

  async getOffers({
    limit,
    nextToken,
    publishedFrom,
    analyzed,
  }: OfferFilter): Promise<OfferPage> {
    const { tableName, client } = this.props;
    const currentMonth = yearMonthOf(DateTime.now());
    const firstMonth =
      publishedFrom === undefined
        ? FIRST_PUBLISHED_MONTH
        : Math.max(
            FIRST_PUBLISHED_MONTH,
            yearMonthOf(DateTime.fromMillis(publishedFrom)),
          );
    const cursor = nextToken
      ? JSON.parse(Buffer.from(nextToken, 'base64url').toString())
      : {};
    let month = Math.min(cursor.month ?? currentMonth, currentMonth);
    let key: QueryCommandOutput['LastEvaluatedKey'] = cursor.key;
    const items: Offer[] = [];

    while (items.length < limit && month >= firstMonth) {
      const { Items = [], LastEvaluatedKey }: QueryCommandOutput =
        await client.send(
          new QueryCommand({
            TableName: tableName,
            IndexName: 'publishedMonthIndex',
            KeyConditionExpression:
              publishedFrom === undefined
                ? 'publishedMonth = :month'
                : 'publishedMonth = :month AND publishedDate >= :from',
            ExpressionAttributeValues: {
              ':month': month,
              ...(publishedFrom !== undefined && { ':from': publishedFrom }),
              ...(analyzed !== undefined && { ':analyzed': analyzed }),
            },
            // ponytail: FilterExpression runs after Limit, so a rare match scans many items per page
            ...(analyzed !== undefined && {
              FilterExpression: analyzed
                ? 'analyzed = :analyzed'
                : 'attribute_not_exists(analyzed) OR analyzed = :analyzed',
            }),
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
        month >= firstMonth
          ? Buffer.from(JSON.stringify({ month, key })).toString('base64url')
          : undefined,
    };
  }
}
