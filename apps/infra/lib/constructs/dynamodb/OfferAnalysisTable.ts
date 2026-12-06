import { RemovalPolicy } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import type { Construct } from 'constructs';

export interface OfferAnalysisTableProps {
  readonly tableName: string;
}

export class OfferAnalysisTable extends dynamodb.Table {
  constructor(scope: Construct, id: string, props: OfferAnalysisTableProps) {
    super(scope, id, {
      tableName: props.tableName,
      partitionKey: { name: 'offerId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });
  }
}
