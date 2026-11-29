import { RemovalPolicy } from 'aws-cdk-lib';
import * as logs from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

export interface WebFunctionLogGroupProps {
  readonly functionName: string;
}

export class WebFunctionLogGroup extends logs.LogGroup {
  constructor(scope: Construct, id: string, props: WebFunctionLogGroupProps) {
    super(scope, id, {
      logGroupName: `/aws/lambda/web/${props.functionName}`,
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }
}
