import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import {
  BatchWriteCommand,
  type BatchWriteCommandInput,
  type BatchWriteCommandOutput,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { OfferAnalysis } from '@offers-api/contracts';

import type { MatchStore } from '../application/ports';
import type { Match } from '../domain/Analysis';

interface DynamoMatchStoreProps {
  client: DynamoDBDocumentClient;
  tableName: string;
  sleep?: (ms: number) => Promise<void>;
}

// ponytail: sin cap de reintentos, igual que DynamoRepositoryImp
export class DynamoMatchStore implements MatchStore {
  constructor(private readonly props: DynamoMatchStoreProps) {}

  async save(matches: Match[]): Promise<void> {
    const { client, tableName, sleep = (ms) => setTimeout(ms) } = this.props;
    for (let i = 0; i < matches.length; i += 25) {
      let pending: BatchWriteCommandInput['RequestItems'] = {
        [tableName]: matches.slice(i, i + 25).map((match) => ({
          PutRequest: { Item: toItem(match) },
        })),
      };
      for (let attempt = 0; pending && Object.keys(pending).length; attempt++) {
        if (attempt) await sleep(2 ** attempt * 50);
        const out: BatchWriteCommandOutput = await client.send(
          new BatchWriteCommand({ RequestItems: pending }),
        );
        pending = out.UnprocessedItems;
      }
    }
  }
}

// Tipado con el contrato: si el shape diverge, no compila.
const toItem = ({ offerId, analysis }: Match): OfferAnalysis => ({
  ...analysis,
  offerId,
  id: randomUUID(),
  creationDate: Date.now(),
});
