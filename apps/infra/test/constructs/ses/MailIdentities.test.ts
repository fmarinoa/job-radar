import assert from 'node:assert/strict';
import { it } from 'node:test';
import { App, Stack } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';

import { MailIdentities } from '../../../lib/constructs/ses/MailIdentities';

it('MailIdentities: identidad de dominio con DKIM Easy 2048 y de destinatario', () => {
  const stack = new Stack(new App());
  new MailIdentities(stack, 'I', {
    mailDomain: 'mail.test.dev',
    alertEmail: 'a@b.co',
  });
  const t = Template.fromStack(stack);

  t.resourceCountIs('AWS::SES::EmailIdentity', 2);
  t.hasResourceProperties('AWS::SES::EmailIdentity', {
    EmailIdentity: 'mail.test.dev',
    DkimSigningAttributes: { NextSigningKeyLength: 'RSA_2048_BIT' },
  });
  t.hasResourceProperties('AWS::SES::EmailIdentity', {
    EmailIdentity: 'a@b.co',
  });
});

it('MailIdentities: expone los 3 pares de DKIM como salidas', () => {
  const stack = new Stack(new App());
  new MailIdentities(stack, 'I', {
    mailDomain: 'mail.test.dev',
    alertEmail: 'a@b.co',
  });
  const outputs = Object.keys(Template.fromStack(stack).findOutputs('*'));
  assert.equal(outputs.filter((k) => /dkimDnsToken/.test(k)).length, 6);
});
