import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { before, describe, it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';

import { MailerFunction } from '../../../lib/constructs/lambda/MailerFunction';
import { FunctionLogGroup } from '../../../lib/constructs/logs/FunctionLogGroup';
import { MailIdentities } from '../../../lib/constructs/ses/MailIdentities';

describe('MailerFunction', () => {
  let t: Template;
  before(() => {
    // El construct empaqueta <INIT_CWD>/apps/mailer/dist: se apunta a uno temporal.
    const root = mkdtempSync(join(tmpdir(), 'infra-'));
    mkdirSync(join(root, 'apps/mailer/dist'), { recursive: true });
    writeFileSync(join(root, 'apps/mailer/dist/index.mjs'), '');
    process.env.INIT_CWD = root;

    const stack = new Stack(new App());
    const identities = new MailIdentities(stack, 'I', {
      mailDomain: 'mail.test.dev',
      alertEmail: 'a@b.co',
    });
    new MailerFunction(stack, 'F', {
      functionName: 'OffersMailerTest',
      mailFrom: 'ofertas@mail.test.dev',
      mailTo: 'a@b.co',
      identities: [identities.domainIdentity, identities.recipientIdentity],
      logGroup: new FunctionLogGroup(stack, 'L', {
        functionName: 'OffersMailerTest',
      }),
    });
    t = Template.fromStack(stack);
  });

  it('Node.js 24, index.handler, 1 min y variables de entorno', () =>
    t.hasResourceProperties('AWS::Lambda::Function', {
      FunctionName: 'OffersMailerTest',
      Runtime: 'nodejs24.x',
      Handler: 'index.handler',
      Timeout: 60,
      MemorySize: 256,
      Environment: {
        Variables: Match.objectLike({
          MAIL_FROM: 'ofertas@mail.test.dev',
          MAIL_TO: 'a@b.co',
          NODE_OPTIONS: '--enable-source-maps',
        }),
      },
    }));

  it('ses:SendEmail sobre las dos identidades', () =>
    t.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'ses:SendEmail',
            Resource: Match.arrayWith([
              Match.objectLike({ 'Fn::Join': Match.anyValue() }),
            ]),
          }),
        ]),
      },
    }));

  it('no tiene acceso a DynamoDB', () => {
    assert.equal(JSON.stringify(t.toJSON()).includes('dynamodb:'), false);
  });
});
