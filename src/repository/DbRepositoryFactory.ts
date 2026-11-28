import { resolve } from 'node:path';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

import type { DbRepository } from './DbRepository';
import { dynaliteConfig } from './DynaliteServer';
import { DynamoRepositoryImp } from './DynamoRepositoryImp';
import { FileRepositoryImp } from './FileRepositoryImp';

export interface DbRepositoryFactoryProps {
  provider: 'file' | 'dynamo';
  tableName: string;
  dynaliteEnabled?: boolean;
}

export const createDbRepository = ({
  provider,
  tableName,
  dynaliteEnabled,
}: DbRepositoryFactoryProps): DbRepository => {
  switch (provider) {
    case 'file':
      return new FileRepositoryImp({
        filePath: resolve(process.cwd(), `data/filesystem/${tableName}.jsonl`),
      });
    case 'dynamo':
      return new DynamoRepositoryImp({
        client: DynamoDBDocumentClient.from(
          new DynamoDBClient(dynaliteEnabled ? dynaliteConfig : {}),
          {
            marshallOptions: {
              removeUndefinedValues: true,
            },
          },
        ),
        tableName,
      });
    default:
      throw new Error(`Unsupported provider: ${provider}`);
  }
};
