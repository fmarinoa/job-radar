import { it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as lambda from 'aws-cdk-lib/aws-lambda';

import { ErrorsAlarms } from '../../../lib/constructs/alarms/ErrorsAlarms';

it('ErrorsAlarms: topic con suscripción por email y una alarma de Errors por función', () => {
  const stack = new Stack(new App());
  const functions = ['A', 'B'].map((id) =>
    lambda.Function.fromFunctionArn(
      stack,
      id,
      `arn:aws:lambda:us-east-2:123456789012:function:${id}`,
    ),
  );
  new ErrorsAlarms(stack, 'E', { alertEmail: 'a@b.co', functions });

  const t = Template.fromStack(stack);
  t.resourceCountIs('AWS::SNS::Topic', 1);
  t.hasResourceProperties('AWS::SNS::Subscription', {
    Protocol: 'email',
    Endpoint: 'a@b.co',
  });
  t.resourceCountIs('AWS::CloudWatch::Alarm', 2);
  t.hasResourceProperties('AWS::CloudWatch::Alarm', {
    MetricName: 'Errors',
    Namespace: 'AWS/Lambda',
    Statistic: 'Sum',
    Period: 300,
    Threshold: 1,
    EvaluationPeriods: 1,
    ComparisonOperator: 'GreaterThanOrEqualToThreshold',
    TreatMissingData: 'notBreaching',
    AlarmActions: [{ Ref: Match.stringLikeRegexp('^ETopic') }],
  });
});
