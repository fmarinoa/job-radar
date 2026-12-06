import { Duration } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as actions from 'aws-cdk-lib/aws-cloudwatch-actions';
import type * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as subscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import { Construct } from 'constructs';

export interface ErrorsAlarmsProps {
  readonly alertEmail: string;
  readonly functions: lambda.IFunction[];
}

export class ErrorsAlarms extends Construct {
  constructor(scope: Construct, id: string, props: ErrorsAlarmsProps) {
    super(scope, id);

    const topic = new sns.Topic(this, 'Topic');
    topic.addSubscription(
      new subscriptions.EmailSubscription(props.alertEmail),
    );

    for (const fn of props.functions) {
      new cloudwatch.Alarm(this, `${fn.node.id}Errors`, {
        metric: fn.metricErrors({
          statistic: 'Sum',
          period: Duration.minutes(5),
        }),
        threshold: 1,
        evaluationPeriods: 1,
        comparisonOperator:
          cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
        treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
      }).addAlarmAction(new actions.SnsAction(topic));
    }
  }
}
