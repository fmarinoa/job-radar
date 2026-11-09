import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { DynamoRepositoryImp } from './DynamoRepositoryImp';

export const dbRepository = new DynamoRepositoryImp({
  client: DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: {
      removeUndefinedValues: true,
    },
  }),
  tableName: process.env.OFFERS_TABLE_NAME,
});
