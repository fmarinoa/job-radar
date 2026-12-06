import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { OffersTable } from '../../../lib/constructs/dynamodb/OffersTable';
import { OffersWebFunction } from '../../../lib/constructs/lambda/OffersWebFunction';
import { WebFunctionLogGroup } from '../../../lib/constructs/logs/WebFunctionLogGroup';

describe('OffersWebFunction', () => {
  let t: Template;
  before(() => {
    // El construct empaqueta <INIT_CWD>/apps/backend/dist: se apunta a uno temporal.
    const root = mkdtempSync(join(tmpdir(), 'infra-'));
    mkdirSync(join(root, 'apps/backend/dist'), { recursive: true });
    writeFileSync(join(root, 'apps/backend/dist/index.mjs'), '');
    process.env.INIT_CWD = root;

    const stack = new Stack(new App());
    new OffersWebFunction(stack, 'F', {
      functionName: 'OffersLambdaTest',
      endpointName: 'dev',
      table: new OffersTable(stack, 'T', { tableName: 'OffersTest' }),
      logGroup: new WebFunctionLogGroup(stack, 'L', {
        functionName: 'OffersLambdaTest',
      }),
      apiClients: '[{"name":"c"}]',
    });
    t = Template.fromStack(stack);
  });

  it('función con el nombre indicado', () =>
    t.hasResourceProperties('AWS::Lambda::WebFunction', {
      FunctionName: 'OffersLambdaTest',
    }));

  it('Node.js 24, entrypoint index.mjs y variables de entorno', () =>
    t.hasResourceProperties('AWS::Lambda::WebFunctionRevision', {
      BuildConfig: Match.objectLike({
        RuntimeConfig: { Runtime: 'nodejs24.x' },
      }),
      ServiceConfig: Match.objectLike({
        EnvironmentVariables: {
          PROVIDER_DB: 'dynamo',
          OFFERS_TABLE_NAME: Match.anyValue(),
          API_CLIENTS: '[{"name":"c"}]',
          NODE_OPTIONS: '--enable-source-maps',
          AWS_LAMBDA_NODEJS_ENTRYPOINT: 'index.mjs',
        },
      }),
    }));

  it('endpoint con auth de la aplicación, rate limit y entornos máximos', () =>
    t.hasResourceProperties('AWS::Lambda::WebFunctionEndpoint', {
      EndpointName: 'dev',
      AuthType: 'ApplicationManaged',
      ThrottleConfig: { RateLimit: 100 },
      ScalingConfig: { MaxEnvironments: 2 },
    }));

  it('concede lectura/escritura sobre la tabla y sus índices', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith([
              'dynamodb:Query',
              'dynamodb:BatchWriteItem',
            ]),
            Resource: Match.arrayWith([
              Match.objectLike({ 'Fn::Join': Match.anyValue() }),
            ]),
          }),
        ]),
      },
    }));
});
