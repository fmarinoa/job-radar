import { join } from 'node:path';
import { Duration } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import type * as logs from 'aws-cdk-lib/aws-logs';
import type * as ses from 'aws-cdk-lib/aws-ses';
import type { Construct } from 'constructs';

export interface MailerFunctionProps {
  readonly functionName: string;
  readonly mailFrom: string;
  readonly mailTo: string;
  readonly identities: ses.IEmailIdentity[];
  readonly logGroup: logs.ILogGroup;
}

export class MailerFunction extends lambda.Function {
  constructor(scope: Construct, id: string, props: MailerFunctionProps) {
    super(scope, id, {
      functionName: props.functionName,
      runtime: lambda.Runtime.NODEJS_24_X,
      handler: 'index.handler',
      code: lambda.Code.fromAsset(
        join(process.env.INIT_CWD ?? process.cwd(), 'apps/mailer/dist'),
      ),
      timeout: Duration.minutes(1),
      memorySize: 256,
      logGroup: props.logGroup,
      environment: {
        MAIL_FROM: props.mailFrom,
        MAIL_TO: props.mailTo,
        NODE_OPTIONS: '--enable-source-maps',
      },
    });

    this.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['ses:SendEmail'],
        resources: props.identities.map(
          (identity) => identity.emailIdentityArn,
        ),
      }),
    );
  }
}
