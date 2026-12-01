import { it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';

import { WebFunctionLogGroup } from '../../../lib/constructs/logs/WebFunctionLogGroup';

it('WebFunctionLogGroup: nombre /aws/lambda/web/<función>, 1 mes, DESTROY', () => {
  const stack = new Stack(new App());
  new WebFunctionLogGroup(stack, 'L', { functionName: 'OffersLambdaTest' });

  Template.fromStack(stack).hasResource('AWS::Logs::LogGroup', {
    Properties: {
      LogGroupName: '/aws/lambda/web/OffersLambdaTest',
      RetentionInDays: 30,
    },
    DeletionPolicy: 'Delete',
  });
});
