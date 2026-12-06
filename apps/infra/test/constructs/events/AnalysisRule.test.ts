import { it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import * as lambda from 'aws-cdk-lib/aws-lambda';

import { AnalysisRule } from '../../../lib/constructs/events/AnalysisRule';

it('AnalysisRule: patrón OffersAnalyzed y mailer como target con 2 reintentos', () => {
  const stack = new Stack(new App());
  const target = lambda.Function.fromFunctionArn(
    stack,
    'M',
    'arn:aws:lambda:us-east-2:123456789012:function:OffersMailerTest',
  );
  new AnalysisRule(stack, 'R', { target });

  Template.fromStack(stack).hasResourceProperties('AWS::Events::Rule', {
    EventPattern: {
      source: ['offers.analyzer'],
      'detail-type': ['OffersAnalyzed'],
    },
    Targets: [
      Match.objectLike({
        Arn: 'arn:aws:lambda:us-east-2:123456789012:function:OffersMailerTest',
        RetryPolicy: { MaximumRetryAttempts: 2 },
      }),
    ],
  });
});
