import { it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';

import { OfferAnalysisTable } from '../../../lib/constructs/dynamodb/OfferAnalysisTable';

it('OfferAnalysisTable: PK offerId, SK id, on-demand y política RETAIN', () => {
  const stack = new Stack(new App());
  new OfferAnalysisTable(stack, 'T', { tableName: 'OfferAnalysisTest' });

  Template.fromStack(stack).hasResource('AWS::DynamoDB::Table', {
    Properties: {
      TableName: 'OfferAnalysisTest',
      BillingMode: 'PAY_PER_REQUEST',
      KeySchema: [
        { AttributeName: 'offerId', KeyType: 'HASH' },
        { AttributeName: 'id', KeyType: 'RANGE' },
      ],
    },
    DeletionPolicy: 'Retain',
    UpdateReplacePolicy: 'Retain',
  });
});
