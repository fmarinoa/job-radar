import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { SESv2Client } from '@aws-sdk/client-sesv2';

import { MailError } from '../../src/errors';
import { SesMailer } from '../../src/infrastructure/SesMailer';

// biome-ignore lint/suspicious/noExplicitAny: input crudo del comando
type Command = { constructor: { name: string }; input: any };

const setup = (fail?: Error) => {
  const sent: Command[] = [];
  const client = {
    send: async (cmd: Command) => {
      sent.push(cmd);
      if (fail) throw fail;
      return {};
    },
  };
  const mailer = new SesMailer({
    client: client as unknown as SESv2Client,
    from: 'from@test.dev',
    to: 'to@test.dev',
  });
  return { sent, mailer };
};

describe('SesMailer', () => {
  it('envia un SendEmail con la forma exacta', async () => {
    const { sent, mailer } = setup();

    await mailer.send({ subject: 'S', html: '<p>h</p>', text: 't' });

    assert.equal(sent[0].constructor.name, 'SendEmailCommand');
    assert.deepEqual(sent[0].input, {
      FromEmailAddress: 'from@test.dev',
      Destination: { ToAddresses: ['to@test.dev'] },
      Content: {
        Simple: {
          Subject: { Data: 'S', Charset: 'UTF-8' },
          Body: {
            Html: { Data: '<p>h</p>', Charset: 'UTF-8' },
            Text: { Data: 't', Charset: 'UTF-8' },
          },
        },
      },
    });
  });

  it('un fallo de SES se envuelve en MailError', async () => {
    const { mailer } = setup(new Error('throttled'));

    await assert.rejects(
      mailer.send({ subject: 'S', html: '', text: '' }),
      MailError,
    );
  });
});
