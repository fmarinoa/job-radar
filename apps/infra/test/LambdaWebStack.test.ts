import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, it } from 'node:test';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { LambdaWebStack } from '../lib/LambdaWebStack';

let t: Template;
before(() => {
  const root = mkdtempSync(join(tmpdir(), 'infra-'));
  mkdirSync(join(root, 'dist'));
  writeFileSync(join(root, 'dist/index.mjs'), '');
  process.env.INIT_CWD = root;

  t = Template.fromStack(
    new LambdaWebStack(new App(), 'S', {
      functionName: 'OffersLambdaTest',
      offersTableName: 'OffersTest',
      endpointName: 'dev',
      apiClients: '[]',
    }),
  );
});

it('LambdaWebStack: compone tabla, log group, función y endpoint', () => {
  t.resourceCountIs('AWS::DynamoDB::Table', 1);
  t.hasResourceProperties('AWS::Logs::LogGroup', {
    LogGroupName: '/aws/lambda/web/OffersLambdaTest',
  });
  t.resourceCountIs('AWS::Lambda::WebFunction', 1);
  t.resourceCountIs('AWS::Lambda::WebFunctionEndpoint', 1);
});

it('LambdaWebStack: expone la salida WebFunctionEndpoint con https://', () =>
  t.hasOutput('WebFunctionEndpoint', {
    Value: {
      'Fn::Join': [
        '',
        [
          'https://',
          {
            'Fn::GetAtt': [
              Match.stringLikeRegexp('^WebFunctionEndpoint'),
              'DomainName',
            ],
          },
        ],
      ],
    },
  }));
