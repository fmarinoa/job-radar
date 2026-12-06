import { it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';

import { FunctionLogGroup } from '../../../lib/constructs/logs/FunctionLogGroup';

it('FunctionLogGroup: nombre /aws/lambda/<función>, 1 mes, DESTROY', () => {
  const stack = new Stack(new App());
  new FunctionLogGroup(stack, 'L', { functionName: 'OffersAnalyzerTest' });

  Template.fromStack(stack).hasResource('AWS::Logs::LogGroup', {
    Properties: {
      LogGroupName: '/aws/lambda/OffersAnalyzerTest',
      RetentionInDays: 30,
    },
    DeletionPolicy: 'Delete',
  });
});
