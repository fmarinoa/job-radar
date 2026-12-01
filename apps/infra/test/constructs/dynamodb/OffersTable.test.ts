import { describe, it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';

import { OffersTable } from '../../../lib/constructs/dynamodb/OffersTable';

const template = () => {
  const stack = new Stack(new App());
  new OffersTable(stack, 'T', { tableName: 'OffersTest' });
  return Template.fromStack(stack);
};

describe('OffersTable', () => {
  it('tabla on-demand con clave id y política RETAIN', () => {
    const t = template();
    t.resourceCountIs('AWS::DynamoDB::Table', 1);
    t.hasResource('AWS::DynamoDB::Table', {
      Properties: {
        TableName: 'OffersTest',
        BillingMode: 'PAY_PER_REQUEST',
        KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
      },
      DeletionPolicy: 'Retain',
      UpdateReplacePolicy: 'Retain',
    });
  });

  it('GSI publishedMonthIndex (publishedMonth HASH, publishedDate RANGE, ALL)', () =>
    template().hasResourceProperties('AWS::DynamoDB::Table', {
      GlobalSecondaryIndexes: [
        {
          IndexName: 'publishedMonthIndex',
          KeySchema: [
            { AttributeName: 'publishedMonth', KeyType: 'HASH' },
            { AttributeName: 'publishedDate', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'ALL' },
        },
      ],
      AttributeDefinitions: [
        { AttributeName: 'id', AttributeType: 'S' },
        { AttributeName: 'publishedMonth', AttributeType: 'N' },
        { AttributeName: 'publishedDate', AttributeType: 'N' },
      ],
    }));
});
