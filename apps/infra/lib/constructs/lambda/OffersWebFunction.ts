import { join } from 'node:path';
import type * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import type * as logs from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

export interface OffersWebFunctionProps {
  readonly functionName: string;
  readonly endpointName: string;
  readonly table: dynamodb.ITable;
  readonly logGroup: logs.ILogGroup;
}

export class OffersWebFunction extends lambda.WebFunction {
  constructor(scope: Construct, id: string, props: OffersWebFunctionProps) {
    const code = lambda.WebFunctionCode.fromAssetToManagedBucket(
      join(process.env.INIT_CWD ?? process.cwd(), 'dist'),
    );
    super(scope, id, {
      webFunctionName: props.functionName,
      logGroup: props.logGroup,
      code,
      runtime: lambda.WebFunctionRuntime.NODEJS_24_X,
      entryPoint: 'index.mjs',
      defaultEndpointAuth: lambda.WebFunctionAuthType.APPLICATION_MANAGED,
      defaultEndpoint: { endpointName: props.endpointName },
      environment: {
        PROVIDER_DB: 'dynamo',
        OFFERS_TABLE_NAME: props.table.tableName,
      },
    });

    props.table.grantReadWriteData(this);
  }
}
