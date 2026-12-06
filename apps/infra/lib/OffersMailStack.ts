import { Stack, type StackProps } from 'aws-cdk-lib';
import type { Construct } from 'constructs';

import { MailIdentities } from './constructs/ses/MailIdentities';

export interface OffersMailStackProps extends StackProps {
  readonly mailDomain: string;
  readonly alertEmail: string;
}

// Sin sufijo de entorno: las identidades SES son únicas por cuenta y región,
// así que dev y prod comparten este stack y las referencian por nombre.
export class OffersMailStack extends Stack {
  constructor(scope: Construct, id: string, props: OffersMailStackProps) {
    super(scope, id, props);
    new MailIdentities(this, 'MailIdentities', props);
  }
}
