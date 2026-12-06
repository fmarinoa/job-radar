import { SESv2Client } from '@aws-sdk/client-sesv2';
import { CatalogError } from '@fmarinoa/error-catalog';

import { parseEvent } from './application/parseEvent';
import { SendDigest } from './application/SendDigest';
import { loadConfig } from './config';
import { SesMailer } from './infrastructure/SesMailer';

const ses = new SESv2Client({});

export const handler = async (event: unknown) => {
  try {
    const config = loadConfig();

    await new SendDigest({
      mailer: new SesMailer({
        client: ses,
        from: config.mailFrom,
        to: config.mailTo,
      }),
    }).run(parseEvent(event));
  } catch (error) {
    // Objeto plano: Lambda lo emite como JSON en los logs, sin escapes.
    if (error instanceof CatalogError) console.error(JSON.parse(String(error)));
    throw error;
  }
};
