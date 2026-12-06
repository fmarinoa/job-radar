import { RemovalPolicy } from 'aws-cdk-lib';
import * as logs from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

export interface FunctionLogGroupProps {
  readonly functionName: string;
}

export class FunctionLogGroup extends logs.LogGroup {
  constructor(scope: Construct, id: string, props: FunctionLogGroupProps) {
    super(scope, id, {
      logGroupName: `/aws/lambda/${props.functionName}`,
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }
}
