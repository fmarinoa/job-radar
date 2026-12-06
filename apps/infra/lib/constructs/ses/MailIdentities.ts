import { CfnOutput } from 'aws-cdk-lib';
import * as ses from 'aws-cdk-lib/aws-ses';
import { Construct } from 'constructs';

export interface MailIdentitiesProps {
  readonly mailDomain: string;
  readonly alertEmail: string;
}

// Sandbox de SES: el destinatario también debe estar verificado.
export class MailIdentities extends Construct {
  readonly domainIdentity: ses.EmailIdentity;
  readonly recipientIdentity: ses.EmailIdentity;

  constructor(scope: Construct, id: string, props: MailIdentitiesProps) {
    super(scope, id);

    this.domainIdentity = new ses.EmailIdentity(this, 'Domain', {
      identity: ses.Identity.domain(props.mailDomain),
      dkimSigning: true,
      dkimIdentity: ses.DkimIdentity.easyDkim(
        ses.EasyDkimSigningKeyLength.RSA_2048_BIT,
      ),
    });
    this.recipientIdentity = new ses.EmailIdentity(this, 'Recipient', {
      identity: ses.Identity.email(props.alertEmail),
    });

    const d = this.domainIdentity;
    new CfnOutput(this, 'dkimDnsTokenName1', { value: d.dkimDnsTokenName1 });
    new CfnOutput(this, 'dkimDnsTokenName2', { value: d.dkimDnsTokenName2 });
    new CfnOutput(this, 'dkimDnsTokenName3', { value: d.dkimDnsTokenName3 });
    new CfnOutput(this, 'dkimDnsTokenValue1', { value: d.dkimDnsTokenValue1 });
    new CfnOutput(this, 'dkimDnsTokenValue2', { value: d.dkimDnsTokenValue2 });
    new CfnOutput(this, 'dkimDnsTokenValue3', { value: d.dkimDnsTokenValue3 });
  }
}
