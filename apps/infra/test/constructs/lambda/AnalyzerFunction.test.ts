import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { OfferAnalysisTable } from '../../../lib/constructs/dynamodb/OfferAnalysisTable';
import { AnalyzerFunction } from '../../../lib/constructs/lambda/AnalyzerFunction';
import { FunctionLogGroup } from '../../../lib/constructs/logs/FunctionLogGroup';

describe('AnalyzerFunction', () => {
  let t: Template;
  before(() => {
    // El construct empaqueta <INIT_CWD>/apps/analyzer/dist: se apunta a uno temporal.
    const root = mkdtempSync(join(tmpdir(), 'infra-'));
    mkdirSync(join(root, 'apps/analyzer/dist'), { recursive: true });
    writeFileSync(join(root, 'apps/analyzer/dist/index.mjs'), '');
    process.env.INIT_CWD = root;

    const stack = new Stack(new App(), 'S', {
      env: { region: 'us-east-2', account: '123456789012' },
    });
    new AnalyzerFunction(stack, 'F', {
      functionName: 'OffersAnalyzerTest',
      offersApiUrl: 'https://api.test',
      apiTokenParam: '/offers-api/dev/analyzer-token',
      table: new OfferAnalysisTable(stack, 'T', {
        tableName: 'OfferAnalysisTest',
      }),
      logGroup: new FunctionLogGroup(stack, 'L', {
        functionName: 'OffersAnalyzerTest',
      }),
    });
    t = Template.fromStack(stack);
  });

  it('Node.js 24, index.handler, 5 min y 256 MB', () =>
    t.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'OffersAnalyzerTest',
      Runtime: 'nodejs24.x',
      Handler: 'index.handler',
      Timeout: 300,
      MemorySize: 256,
    }));

  it('variables de entorno (sin MATCH_THRESHOLD ni LOOKBACK_DAYS)', () =>
    t.hasResourceProperties('AWS::Lambda::Function', {
      Environment: {
        Variables: {
          OFFERS_API_URL: 'https://api.test',
          API_TOKEN_PARAM: '/offers-api/dev/analyzer-token',
          OFFER_ANALYSIS_TABLE: Match.anyValue(),
          MODEL_ID: 'us.anthropic.claude-haiku-4-5-20251001-v1:0',
          NODE_OPTIONS: '--enable-source-maps',
        },
      },
    }));

  it('bedrock: perfil us.* y los foundation models de sus 3 regiones', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'bedrock:InvokeModel',
            Resource: Match.arrayWith([
              {
                'Fn::Join': [
                  '',
                  [
                    'arn:',
                    { Ref: 'AWS::Partition' },
                    ':bedrock:us-east-2:123456789012:inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0',
                  ],
                ],
              },
              'arn:aws:bedrock:us-east-1::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0',
              'arn:aws:bedrock:us-east-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0',
              'arn:aws:bedrock:us-west-2::foundation-model/anthropic.claude-haiku-4-5-20251001-v1:0',
            ]),
          }),
        ]),
      },
    }));

  it('ssm:GetParameter solo sobre el parámetro del token', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'ssm:GetParameter',
            Resource: {
              'Fn::Join': [
                '',
                [
                  'arn:',
                  { Ref: 'AWS::Partition' },
                  ':ssm:us-east-2:123456789012:parameter/offers-api/dev/analyzer-token',
                ],
              ],
            },
          }),
        ]),
      },
    }));

  it('events:PutEvents sobre el bus por defecto', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'events:PutEvents',
            Resource: {
              'Fn::Join': [
                '',
                [
                  'arn:',
                  { Ref: 'AWS::Partition' },
                  ':events:us-east-2:123456789012:event-bus/default',
                ],
              ],
            },
          }),
        ]),
      },
    }));

  it('escritura en la tabla (BatchWriteItem)', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith(['dynamodb:BatchWriteItem']),
          }),
        ]),
      },
    }));
});
