import type { SESv2Client } from '@aws-sdk/client-sesv2';
import { SendEmailCommand } from '@aws-sdk/client-sesv2';

import type { Digest, Mailer } from '../application/ports';
import { MailError } from '../errors';

interface SesMailerProps {
  client: Pick<SESv2Client, 'send'>;
  from: string;
  to: string;
}

export class SesMailer implements Mailer {
  constructor(private readonly props: SesMailerProps) {}

  async send({ subject, html, text }: Digest): Promise<void> {
    const { client, from, to } = this.props;
    try {
      await client.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [to] },
          Content: {
            Simple: {
              Subject: { Data: subject, Charset: 'UTF-8' },
              Body: {
                Html: { Data: html, Charset: 'UTF-8' },
                Text: { Data: text, Charset: 'UTF-8' },
              },
            },
          },
        }),
      );
    } catch (error) {
      throw new MailError({ detail: error });
    }
  }
}
