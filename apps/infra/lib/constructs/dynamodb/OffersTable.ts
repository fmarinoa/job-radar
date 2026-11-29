import { RemovalPolicy } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import type { Construct } from 'constructs';

export interface OffersTableProps {
  readonly tableName: string;
}

export class OffersTable extends dynamodb.Table {
  constructor(scope: Construct, id: string, props: OffersTableProps) {
    super(scope, id, {
      tableName: props.tableName,
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.addGlobalSecondaryIndex({
      indexName: 'publishedMonthIndex',
      partitionKey: {
        name: 'publishedMonth',
        type: dynamodb.AttributeType.NUMBER,
      },
      sortKey: { name: 'publishedDate', type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });
  }
}
