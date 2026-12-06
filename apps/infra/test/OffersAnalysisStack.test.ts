import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { OffersAnalysisStack } from '../lib/OffersAnalysisStack';
import { OffersApiStack } from '../lib/OffersApiStack';

describe('OffersAnalysisStack', () => {
  let t: Template;
  before(() => {
    // Los construct empaquetan <INIT_CWD>/apps/{backend,analyzer,mailer}/dist: se apuntan a temporales.
    const root = mkdtempSync(join(tmpdir(), 'infra-'));
    for (const app of ['backend', 'analyzer', 'mailer']) {
      mkdirSync(join(root, `apps/${app}/dist`), { recursive: true });
      writeFileSync(join(root, `apps/${app}/dist/index.mjs`), '');
    }
    process.env.INIT_CWD = root;

    const app = new App();
    const lambdaWeb = new OffersApiStack(app, 'Web', {
      functionName: 'OffersLambdaTest',
      offersTableName: 'OffersTest',
      endpointName: 'dev',
      apiClients: '[]',
    });
    const analyzer = new OffersAnalysisStack(app, 'Analyzer', {
      analyzerFunctionName: 'OffersAnalyzerTest',
      mailerFunctionName: 'OffersMailerTest',
      analysisTableName: 'OfferAnalysisTest',
      endpointName: 'dev',
      offersApiUrl: lambdaWeb.endpointUrl,
      alertEmail: 'a@b.co',
      mailDomain: 'mail.test.dev',
    });
    t = Template.fromStack(analyzer);
  });

  it('compone 1 tabla, 2 funciones, 1 regla y 2 alarmas, sin identidades SES propias', () => {
    t.resourceCountIs('AWS::DynamoDB::Table', 1);
    t.resourceCountIs('AWS::Lambda::Function', 2);
    t.resourceCountIs('AWS::Events::Rule', 1);
    t.resourceCountIs('AWS::CloudWatch::Alarm', 2);
    t.resourceCountIs('AWS::SES::EmailIdentity', 0);
    t.resourceCountIs('AWS::Logs::LogGroup', 2);
  });

  it('OFFERS_API_URL recibe la URL de OffersApiStack por import entre stacks', () => {
    t.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'OffersAnalyzerTest',
      Environment: {
        Variables: Match.objectLike({
          OFFERS_API_URL: {
            'Fn::Join': [
              '',
              ['https://', { 'Fn::ImportValue': Match.anyValue() }],
            ],
          },
        }),
      },
    });
  });

  it('el mailer usa la identidad de dominio para MAIL_FROM y el destinatario para MAIL_TO', () =>
    t.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'OffersMailerTest',
      Environment: {
        Variables: Match.objectLike({
          MAIL_FROM: 'ofertas@mail.test.dev',
          MAIL_TO: 'a@b.co',
        }),
      },
    }));

  it('la regla de análisis apunta al mailer', () =>
    t.hasResourceProperties('AWS::Events::Rule', {
      Targets: [Match.objectLike({ RetryPolicy: { MaximumRetryAttempts: 2 } })],
    }));

  it('ses:SendEmail sobre las identidades de OffersMailStack, por nombre', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'ses:SendEmail',
            Resource: [
              Match.objectLike({
                'Fn::Join': ['', Match.arrayWith([':identity/mail.test.dev'])],
              }),
              Match.objectLike({
                'Fn::Join': ['', Match.arrayWith([':identity/a@b.co'])],
              }),
            ],
          }),
        ]),
      },
    }));
});
