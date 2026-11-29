import { join } from 'node:path';
import { CfnOutput, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import type { Construct } from 'constructs';

export interface LambdaWebStackProps extends StackProps {
  readonly functionName: string;
  readonly offersTableName: string;
  readonly endpointName: string;
}

export class LambdaWebStack extends Stack {
  constructor(scope: Construct, id: string, props: LambdaWebStackProps) {
    super(scope, id, props);

    const offersTable = new dynamodb.Table(this, 'OffersTable', {
      tableName: props.offersTableName,
      partitionKey: {
        name: 'id',
        type: dynamodb.AttributeType.STRING,
      },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    offersTable.addGlobalSecondaryIndex({
      indexName: 'publishedMonthIndex',
      partitionKey: {
        name: 'publishedMonth',
        type: dynamodb.AttributeType.NUMBER,
      },
      sortKey: {
        name: 'publishedDate',
        type: dynamodb.AttributeType.NUMBER,
      },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const webFunction = new lambda.WebFunction(this, 'WebFunction', {
      webFunctionName: props.functionName,
      runtime: lambda.WebFunctionRuntime.NODEJS_24_X,
      code: lambda.WebFunctionCode.fromAssetToManagedBucket(
        join(process.env.INIT_CWD ?? process.cwd(), 'dist'),
      ),
      entryPoint: 'index.mjs',
      defaultEndpointAuth: lambda.WebFunctionAuthType.APPLICATION_MANAGED,
      defaultEndpoint: { endpointName: props.endpointName },
      environment: {
        PROVIDER_DB: 'dynamo',
        OFFERS_TABLE_NAME: offersTable.tableName,
      },
    });

    offersTable.grantReadWriteData(webFunction);

    new CfnOutput(this, 'WebFunctionEndpoint', {
      value: `https://${webFunction.endpoint.domainName}`,
    });
  }
}
