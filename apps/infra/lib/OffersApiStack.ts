import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

import { OffersTable } from './constructs/dynamodb/OffersTable';
import { OffersWebFunction } from './constructs/lambda/OffersWebFunction';
import { WebFunctionLogGroup } from './constructs/logs/WebFunctionLogGroup';

export interface OffersApiStackProps extends StackProps {
  readonly functionName: string;
  readonly offersTableName: string;
  readonly endpointName: string;
  readonly apiClients: string;
}

export class OffersApiStack extends Stack {
  readonly endpointUrl: string;

  constructor(scope: Construct, id: string, props: OffersApiStackProps) {
    super(scope, id, props);

    const table = new OffersTable(this, 'OffersTable', {
      tableName: props.offersTableName,
    });

    const logGroup = new WebFunctionLogGroup(this, 'WebFunctionLogs', {
      functionName: props.functionName,
    });

    const webFunction = new OffersWebFunction(this, 'WebFunction', {
      functionName: props.functionName,
      endpointName: props.endpointName,
      table,
      logGroup,
      apiClients: props.apiClients,
    });

    this.endpointUrl = `https://${webFunction.endpoint.domainName}`;
    new CfnOutput(this, 'WebFunctionEndpoint', { value: this.endpointUrl });
  }
}
